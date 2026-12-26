-- MICROFIX: lista de precios por modelo. Va DESPUÉS de precio_cliente.sql.
-- Valores de referencia de diciembre de 2026, cruzando talleres de Buenos Aires. El gerente los cambia desde Precios y turnos.
begin;
create table if not exists public.precios (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), tipo text not null, marca text not null, modelo text not null,
  precio numeric not null check (precio > 0), precio_mejor numeric check (precio_mejor > precio), visible boolean not null default true, actualizado timestamptz not null default now(),
  unique (user_id, tipo, marca, modelo)
);
alter table public.precios enable row level security;
revoke all on public.precios from anon, authenticated;
grant select, insert, update, delete on public.precios to authenticated;
create policy "ver" on public.precios for select to authenticated using (user_id = (select privado.negocio()));
create policy "crear" on public.precios for insert to authenticated with check (user_id = (select privado.negocio()) and (select privado.es_gerente()));
create policy "editar" on public.precios for update to authenticated using (user_id = (select privado.negocio()) and (select privado.es_gerente())) with check (user_id = (select privado.negocio()));
create policy "borrar" on public.precios for delete to authenticated using (user_id = (select privado.negocio()) and (select privado.es_gerente()));
alter table public.agenda add column if not exists garantia_dias int check (garantia_dias between 1 and 730);

-- "S24+" y "S24" son distintos; "A54" y "A54 5G" son el mismo si no hay un precio aparte
create or replace function privado.clave_modelo(t text, con_red boolean) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(regexp_replace(replace(lower(coalesce(t,'')), '+', ' plus '), case when con_red then '\y(galaxy|samsung|motorola|xiaomi|apple)\y' else '\y(galaxy|samsung|motorola|xiaomi|apple|4g|5g|lte)\y' end, '', 'g'), '[^a-z0-9]', '', 'g') $$;
create or replace function privado.precio_de(p_neg uuid, p_tipo text, p_marca text, p_modelo text) returns public.precios language sql stable security definer set search_path = '' as $$
  select p from public.precios p where p.user_id = p_neg and p.tipo = p_tipo and p.visible and lower(p.marca) = lower(coalesce(p_marca,'')) and privado.clave_modelo(p.modelo, false) = privado.clave_modelo(p_modelo, false)
  order by (privado.clave_modelo(p.modelo, true) = privado.clave_modelo(p_modelo, true)) desc, p.modelo limit 1 $$;

-- Lo que ve el cliente antes de elegir horario
create or replace function public.precio_turno(p_servicio uuid, p_marca text, p_modelo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('precio', coalesce(l.precio, s.precio_inicial), 'mejor', l.precio_mejor, 'de_lista', l.precio is not null, 'minutos', privado.minutos_de(s, p_marca, p_modelo), 'garantia_dias', (select a.garantia_dias from public.agenda a where a.user_id = s.user_id))
  from public.servicios s left join lateral privado.precio_de(s.user_id, s.tipo, p_marca, p_modelo) l on true
  where s.id = p_servicio and s.reservable and s.activo and s.user_id = privado.negocio_publico() $$;
-- El precio del turno sale siempre de la lista, nunca de lo que manda el navegador
create or replace function privado.precio_en_turno() returns trigger language plpgsql security definer set search_path = '' as $$
declare l public.precios;
begin
  if tg_op = 'UPDATE' and (new.marca, new.modelo) is not distinct from (old.marca, old.modelo) then return new; end if;
  l := privado.precio_de(new.user_id, new.tipo, new.marca, new.modelo);
  new.precio_inicial := coalesce(case when new.detalle like '%Calidad superior%' then l.precio_mejor end, l.precio, (select s.precio_inicial from public.servicios s where s.id = new.servicio_id));
  return new;
end $$;
create trigger precio_en_turno before insert or update on public.turnos for each row execute function privado.precio_en_turno();
create or replace function public.subir_precios(p_porcentaje numeric, p_tipo text default null, p_marca text default null) returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not privado.es_gerente() then raise exception 'Solo el gerente cambia los precios'; end if;
  if p_porcentaje is null or p_porcentaje < -50 or p_porcentaje > 200 or p_porcentaje = 0 then raise exception 'Revisá el porcentaje'; end if;
  update public.precios set precio = greatest(round(precio * (1 + p_porcentaje / 100), -3), 1000), precio_mejor = round(precio_mejor * (1 + p_porcentaje / 100), -3), actualizado = now()
    where user_id = privado.negocio() and (p_tipo is null or tipo = p_tipo) and (p_marca is null or marca = p_marca);
  get diagnostics n = row_count; return n;
end $$;
create or replace function public.opciones_turno() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', coalesce(n.nombre,'Microfix'), 'direccion', n.direccion, 'telefono', n.telefono, 'solo_registrados', a.solo_registrados, 'retiro_km', a.retiro_km,
    'servicios', coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'nombre',s.nombre,'tipo',s.tipo,'precio_inicial',s.precio_inicial,'sena',s.sena,'condiciones',s.condiciones) order by s.orden, s.nombre)
      from public.servicios s where s.user_id = a.user_id and s.reservable and s.activo), '[]'))
  from public.agenda a left join public.negocio n on n.user_id = a.user_id where a.user_id = privado.negocio_publico() $$;
revoke execute on function privado.clave_modelo(text, boolean), privado.precio_de(uuid, text, text, text), privado.precio_en_turno() from public;
revoke execute on function public.precio_turno(uuid, text, text), public.subir_precios(numeric, text, text) from public, anon;
grant execute on function public.precio_turno(uuid, text, text) to anon, authenticated;
grant execute on function public.subir_precios(numeric, text, text) to authenticated;

-- modelo:pantalla:pantalla de calidad superior:batería:pin de carga (en miles de pesos)
insert into public.precios(user_id, tipo, marca, modelo, precio, precio_mejor)
select privado.negocio_publico(), v.tipo, d.marca, split_part(d.x, ':', 1), v.p * 1000, v.m * 1000 from (
 select 'Samsung', x from unnest(string_to_array($l$Galaxy A01:75::55:55;Galaxy A01 Core:75::55:55;Galaxy A02:80::55:55;Galaxy A02s:75::55:55;Galaxy A03:85::55:60;Galaxy A03 Core:75::55:55;Galaxy A03s:75::80:55;Galaxy A04:70::55:55;Galaxy A04e:75::80:55;Galaxy A04s:75::55:55;Galaxy A05:75::55:80;Galaxy A05s:80::55:55;Galaxy A06:80::55:55;Galaxy A07:80::55:55;Galaxy A10:75::55:55;Galaxy A10s:75::55:55;Galaxy A11:75::55:55;Galaxy A12:60::55:50;Galaxy A13:75::55:60;Galaxy A14:80::55:50;Galaxy A15:80:205:60:55;Galaxy A16:85:235:70:55;Galaxy A16 5G:90::70:55;Galaxy A17:100::70:55;Galaxy A20:80::55:55;Galaxy A20s:75::55:55;Galaxy A21s:75::55:50;Galaxy A22:80:130:55:55;Galaxy A22 5G:80::55:55;Galaxy A23:75:130:70:55;Galaxy A23 5G:75::85:55;Galaxy A24:105:250:60:70;Galaxy A25:105:215:80:50;Galaxy A26:215::70:55;Galaxy A30:80::55:55;Galaxy A30s:80::55:55;Galaxy A31:80::55:55;Galaxy A32:80:160:55:55;Galaxy A32 5G:105::70:55;Galaxy A33:100::70:70;Galaxy A34:100:180:70:70;Galaxy A35:85::70:70;Galaxy A36:85::70:70;Galaxy A50:80::55:55;Galaxy A51:80:130:70:55;Galaxy A52:85:290:70:70;Galaxy A52s:345::70:70;Galaxy A53:105:275:75:70;Galaxy A54:105:275:80:70;Galaxy A55:90::70:85;Galaxy A56:90:375:70:70;Galaxy A70:100:150:55:75;Galaxy A71:85::55:70;Galaxy A72:105::70:70;Galaxy A73:340::70:70;Galaxy J2 Prime:65::55:55;Galaxy J4+:70::75:55;Galaxy J6+:70::75:55;Galaxy J7 Prime:70::75:55;Galaxy J7 Pro:75::70:55;Galaxy M12:70::75:55;Galaxy M23:75::75:55;Galaxy Note20:330::115:95;Galaxy Note20 Ultra:330::110:95;Galaxy S10:195::80:95;Galaxy S10+:195::80:95;Galaxy S10e:405::70:95;Galaxy S20:180::70:95;Galaxy S20 FE:195::115:95;Galaxy S20+:315::80:95;Galaxy S20 Ultra:325::80:95;Galaxy S21:245::80:95;Galaxy S21 FE:245::80:95;Galaxy S21+:320::80:95;Galaxy S21 Ultra:365::85:95;Galaxy S22:345::80:95;Galaxy S22+:345::80:95;Galaxy S22 Ultra:445::80:95;Galaxy S23:255::120:95;Galaxy S23 FE:255::100:95;Galaxy S23+:400::80:95;Galaxy S23 Ultra:410::115:90;Galaxy S24:255::120:95;Galaxy S24 FE:285::125:95;Galaxy S24+:410::80:95;Galaxy S24 Ultra:415::80:95;Galaxy S25:565::80:95;Galaxy S25 FE:340::130:95;Galaxy S25+:665::80:95;Galaxy S25 Ultra:565::80:95$l$, ';')) x
 union all select 'Motorola', x from unnest(string_to_array($l$Edge 20:85::75:80;Edge 20 Lite:85::75:80;Edge 20 Pro:195::75:80;Edge 30:80:170:75:80;Edge 30 Fusion:250::85:80;Edge 30 Neo:255::85:80;Edge 30 Pro:195::100:80;Edge 30 Ultra:195::75:80;Edge 40:210:355:95:80;Edge 40 Neo:240::100:80;Edge 40 Pro:210::95:80;Edge 50:100::85:80;Edge 50 Fusion:100:255:85:80;Edge 50 Neo:215::85:80;Edge 50 Pro:210::85:80;Edge 50 Ultra:345::130:80;Edge 60:210:390:130:80;Edge 60 Fusion:245::130:80;Edge 60 Pro:210::105:80;Moto E6 Play:75::55:55;Moto E6s:75::55:55;Moto E7:75::55:55;Moto E7 Plus:75::55:55;Moto E7 Power:80::55:55;Moto E13:75::55:55;Moto E14:80::55:55;Moto E15:80::55:55;Moto E20:75::55:55;Moto E22:75::55:55;Moto E30:85::80:55;Moto E32:75::55:55;Moto E40:75::55:55;Moto G04:75::55:55;Moto G04s:80::55:55;Moto G05:80::55:55;Moto G06:85:::55;Moto G6:70::70:55;Moto G6 Play:70::70:55;Moto G6 Plus:75::70:55;Moto G7:80::70:55;Moto G7 Play:80::70:55;Moto G7 Plus:75::70:55;Moto G7 Power:80::55:55;Moto G8:75::55:55;Moto G8 Play:80::70:55;Moto G8 Plus:80::55:55;Moto G8 Power:75::55:55;Moto G8 Power Lite:75::55:55;Moto G9:75::55:55;Moto G9 Play:75::55:55;Moto G9 Plus:75::55:55;Moto G9 Power:80::55:55;Moto G10:80::55:55;Moto G13:80::55:55;Moto G14:80::55:55;Moto G15:80::55:55;Moto G20:75::55:55;Moto G22:70::55:55;Moto G23:85::55:55;Moto G24:80::55:55;Moto G24 Power:80::55:55;Moto G30:75::55:55;Moto G31:80::55:55;Moto G32:80::55:55;Moto G34:80::55:55;Moto G35:85::65:55;Moto G41:80::55:55;Moto G42:85::100:55;Moto G50:75::55:55;Moto G51:85::55:55;Moto G52:80::55:55;Moto G53:80::80:55;Moto G54:80::65:55;Moto G55:75::65:65;Moto G56:155:::65;Moto G60:85::55:55;Moto G60s:75::55:55;Moto G62:::55:55;Moto G71:80::55:65;Moto G72:80::55:65;Moto G73:75::55:65;Moto G75:80::70:65;Moto G82:80::55:65;Moto G84:80::65:65;Moto G85:100::65:65;Moto G100:90::65:65;Moto G200:175::65:65;One Fusion:75::85:55;One Macro:70::70:55;One Hyper:75::70:55;One Vision:180::70:55$l$, ';')) x
 union all select 'Apple', x from unnest(string_to_array($l$iPhone 11:130::100:75;iPhone 11 Pro:140::110:75;iPhone 11 Pro Max:150:200:125:75;iPhone 12 mini:150::100:75;iPhone 12:145:210:110:75;iPhone 12 Pro:145:210:120:75;iPhone 12 Pro Max:220::140:75;iPhone 13 mini:150::110:85;iPhone 13:140:250:120:85;iPhone 13 Pro:170:270:130:85;iPhone 13 Pro Max:180:280:150:85;iPhone 14:150:250:135:85;iPhone 14 Plus:165:260:150:85;iPhone 14 Pro:180:280:145:85;iPhone 14 Pro Max:260:300:170:85;iPhone 15:175:320:145:110;iPhone 15 Plus:220:350:165:110;iPhone 15 Pro:180:390:165:110;iPhone 15 Pro Max:300:390:185:110;iPhone 16:220:410:175:110;iPhone 16 Plus:215:420:195:110;iPhone 16 Pro:270:450:195:110;iPhone 16 Pro Max:355:590:225:110;iPhone 17:505:::;iPhone 17 Pro:580:::;iPhone 17 Pro Max:650:::$l$, ';')) x
 union all select 'Xiaomi', x from unnest(string_to_array($l$Redmi 13C:85:::60;Redmi 15C:75:::60;Redmi Note 9:85:::60;Redmi Note 10S:125:::60;Redmi Note 11:160:::60;Redmi Note 13:190::105:60;Redmi Note 14 Pro:::155:60;POCO C75:::75:60;POCO M6 Pro:::155:60;Mi 9T:::100:60;Mi 11:::155:60$l$, ';')) x
) d(marca, x), lateral (values ('Cambio de pantalla', nullif(split_part(d.x, ':', 2), '')::numeric, nullif(split_part(d.x, ':', 3), '')::numeric), ('Batería', nullif(split_part(d.x, ':', 4), '')::numeric, null), ('Conector de carga', nullif(split_part(d.x, ':', 5), '')::numeric, null)) v(tipo, p, m)
where v.p is not null and privado.negocio_publico() is not null on conflict do nothing;
create trigger registrar after insert or update or delete on public.precios for each row execute function privado.registrar();
notify pgrst, 'reload schema';
commit;
