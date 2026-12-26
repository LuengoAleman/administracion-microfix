-- MICROFIX: guardia por localidad con tiempo de viaje desde Ezpeleta, y quién está de turno. Va DESPUÉS de guardia.sql.
begin;
-- Minutos en auto sin tránsito y km por calle desde Hipólito Yrigoyen 514, Ezpeleta (OpenStreetMap / OSRM, diciembre 2026)
create table if not exists public.zonas_guardia (partido text not null, localidad text not null, minutos int not null check (minutos > 0), km int not null, activa boolean not null default true, primary key (partido, localidad));
alter table public.zonas_guardia enable row level security;
revoke all on public.zonas_guardia from anon, authenticated;
grant select, update (activa) on public.zonas_guardia to authenticated;
drop policy if exists "ver" on public.zonas_guardia; drop policy if exists "editar" on public.zonas_guardia;
create policy "ver" on public.zonas_guardia for select to authenticated using ((select privado.negocio()) is not null);
create policy "editar" on public.zonas_guardia for update to authenticated using ((select privado.es_gerente())) with check ((select privado.es_gerente()));
insert into public.zonas_guardia(partido, localidad, minutos, km) values
 ('Quilmes','Bernal',11,8),('Quilmes','Bernal Oeste',17,12),('Quilmes','Don Bosco',13,9),('Quilmes','Ezpeleta',3,1),('Quilmes','Ezpeleta Oeste',8,5),
 ('Quilmes','Quilmes',7,4),('Quilmes','Quilmes Oeste',13,9),('Quilmes','San Francisco Solano',14,10),('Quilmes','Villa La Florida',11,8),('Berazategui','Berazategui',7,4),
 ('Berazategui','Berazategui Oeste',7,4),('Berazategui','El Pato',21,23),('Berazategui','Gutiérrez',16,12),('Berazategui','Hudson',14,11),('Berazategui','Pereyra',30,27),
 ('Berazategui','Plátanos',11,8),('Berazategui','Ranelagh',11,7),('Berazategui','Sourigues',11,8),('Berazategui','Villa España',9,6),('Avellaneda','Avellaneda',22,18),
 ('Avellaneda','Crucecita',22,18),('Avellaneda','Dock Sud',22,18),('Avellaneda','Gerli',25,18),('Avellaneda','Piñeyro',27,22),('Avellaneda','Sarandí',20,14),
 ('Avellaneda','Villa Domínico',17,12),('Avellaneda','Wilde',16,11),('Lanús','Lanús Este',24,18),('Lanús','Lanús Oeste',30,21),('Lanús','Monte Chingolo',22,16),
 ('Lanús','Remedios de Escalada',30,22),('Lanús','Valentín Alsina',30,23),('Lomas de Zamora','Banfield',28,20),('Lomas de Zamora','Llavallol',32,24),('Lomas de Zamora','Lomas de Zamora',28,20),
 ('Lomas de Zamora','Temperley',27,19),('Lomas de Zamora','Turdera',31,22),('Lomas de Zamora','Villa Centenario',34,25),('Lomas de Zamora','Villa Fiorito',37,27),('Almirante Brown','Adrogué',26,19),
 ('Almirante Brown','Burzaco',25,19),('Almirante Brown','Claypole',17,12),('Almirante Brown','Don Orione',21,15),('Almirante Brown','Glew',34,27),('Almirante Brown','José Mármol',23,17),
 ('Almirante Brown','Longchamps',30,22),('Almirante Brown','Malvinas Argentinas',30,23),('Almirante Brown','Ministro Rivadavia',25,18),('Almirante Brown','Rafael Calzada',22,15),('Almirante Brown','San José',20,14),
 ('Florencio Varela','Bosques',13,9),('Florencio Varela','Florencio Varela',15,10),('Florencio Varela','Gobernador Costa',18,13),('Florencio Varela','Ingeniero Allan',22,22),('Florencio Varela','Villa San Luis',24,16),
 ('Florencio Varela','Villa Santa Rosa',23,14),('Florencio Varela','Villa Vatteone',20,13),('Florencio Varela','Zeballos',14,10),('Esteban Echeverría','9 de Abril',38,32),('Esteban Echeverría','Canning',41,31),
 ('Esteban Echeverría','El Jagüel',40,32),('Esteban Echeverría','Luis Guillón',34,27),('Esteban Echeverría','Monte Grande',35,28),('Ezeiza','Carlos Spegazzini',57,44),('Ezeiza','Ezeiza',45,35),
 ('Ezeiza','La Unión',49,38),('Ezeiza','Tristán Suárez',54,41),('CABA','Agronomía',46,36),('CABA','Almagro',35,28),('CABA','Balvanera',31,26),
 ('CABA','Barracas',27,22),('CABA','Belgrano',42,34),('CABA','Boedo',31,27),('CABA','Caballito',36,30),('CABA','Chacarita',42,34),
 ('CABA','Coghlan',44,38),('CABA','Colegiales',42,34),('CABA','Constitución',26,24),('CABA','Flores',38,32),('CABA','Floresta',41,36),
 ('CABA','La Boca',24,20),('CABA','La Paternal',41,34),('CABA','Liniers',41,37),('CABA','Mataderos',40,36),('CABA','Monserrat',28,24),
 ('CABA','Monte Castro',43,38),('CABA','Nueva Pompeya',33,25),('CABA','Núñez',41,36),('CABA','Palermo',36,30),('CABA','Parque Avellaneda',37,35),
 ('CABA','Parque Chacabuco',33,29),('CABA','Parque Chas',45,36),('CABA','Parque Patricios',32,27),('CABA','Puerto Madero',26,23),('CABA','Recoleta',33,28),
 ('CABA','Retiro',30,26),('CABA','Saavedra',45,42),('CABA','San Cristóbal',28,25),('CABA','San Nicolás',29,25),('CABA','San Telmo',25,22),
 ('CABA','Vélez Sarsfield',39,35),('CABA','Versalles',41,38),('CABA','Villa Crespo',38,32),('CABA','Villa del Parque',46,36),('CABA','Villa Devoto',46,44),
 ('CABA','Villa General Mitre',41,34),('CABA','Villa Lugano',38,36),('CABA','Villa Luro',39,36),('CABA','Villa Ortúzar',44,36),('CABA','Villa Pueyrredón',48,38),
 ('CABA','Villa Real',42,40),('CABA','Villa Riachuelo',40,31),('CABA','Villa Santa Rita',44,35),('CABA','Villa Soldati',37,28),('CABA','Villa Urquiza',47,43)
on conflict (partido, localidad) do update set minutos = excluded.minutos, km = excluded.km;
-- La guardia no sale a más de 25 km por calle desde Ezpeleta
update public.zonas_guardia set activa = false where km >= 25;

alter table public.agenda add column if not exists guardias jsonb not null default '[]' check (jsonb_typeof(guardias) = 'array' and length(guardias::text) < 4000);
alter table public.agenda add column if not exists guardia_salida int not null default 20 check (guardia_salida between 0 and 240);
alter table public.agenda alter column guardia_demora set default 'Informe entre 3 y 24 horas después de recibir el equipo en el taller';
update public.agenda set guardia_demora = default where coalesce(guardia_demora,'') = '';
alter table public.turnos add column if not exists viaje_desde int, add column if not exists viaje_hasta int;

-- Preparación + viaje según la hora: noche libre, día normal u hora pico. Redondea a 5 minutos
create or replace function privado.viaje(p_minutos int, p_salida int, p_momento timestamptz default now()) returns int[] language sql stable set search_path = '' as $$
  with h as (select extract(hour from p_momento at time zone 'America/Argentina/Buenos_Aires') h, extract(isodow from p_momento at time zone 'America/Argentina/Buenos_Aires') d),
  m as (select p_minutos * case when h.h >= 22 or h.h < 6 then 1.1 when h.d <= 5 and (h.h between 7 and 9 or h.h between 16 and 19) then 1.7 else 1.35 end x from h)
  select array[(ceil((p_salida + x) / 5) * 5)::int, (ceil((p_salida + x * 1.25 + 5) / 5) * 5)::int] from m $$;
create or replace function public.opciones_guardia() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('activa', a.guardia_activa and coalesce(a.guardia_telefono,'') <> '', 'precio', a.guardia_precio, 'condiciones', a.guardia_condiciones, 'demora', a.guardia_demora, 'salida', a.guardia_salida, 'telefono', n.telefono, 'titular_legal', n.titular_legal, 'cuit', n.cuit, 'direccion', n.direccion, 'mp', a.mp_activo,
    'zonas', case when a.guardia_activa then (select jsonb_agg(jsonb_build_object('partido', z.partido, 'localidad', z.localidad, 'viaje', to_jsonb(privado.viaje(z.minutos, a.guardia_salida))) order by z.partido = 'CABA', z.partido, z.localidad) from public.zonas_guardia z where z.activa) end)
  from public.agenda a left join public.negocio n on n.user_id = a.user_id where a.user_id = privado.negocio_publico() $$;
create or replace function public.pedir_guardia(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.agenda; z public.zonas_guardia; v int[]; v_cod text; t text := regexp_replace(coalesce(p->>'telefono',''),'\D','','g'); n text := left(trim(coalesce(p->>'nombre','')),80); d text := left(trim(coalesce(p->>'direccion','')),160);
  h json := nullif(current_setting('request.headers', true),'')::json; v_ip text := 'guardia ' || coalesce(h->>'cf-connecting-ip', trim(split_part(h->>'x-forwarded-for', ',', -1)), '?');
begin
  delete from public.consultas_publicas where momento < now() - interval '1 day';
  if (select count(*) from public.consultas_publicas q where q.ip = v_ip and q.momento > now() - interval '1 hour') >= 6 then return jsonb_build_object('error','Hubo muchos intentos. Escribinos por WhatsApp.'); end if;
  insert into public.consultas_publicas(ip) values (v_ip);
  select * into a from public.agenda where user_id = privado.negocio_publico();
  if a.user_id is null or not a.guardia_activa or coalesce(a.guardia_telefono,'') = '' then return jsonb_build_object('error','La guardia no está disponible en este momento. Escribinos por WhatsApp.'); end if;
  if length(n) < 3 then return jsonb_build_object('error','Falta tu nombre y apellido.'); end if;
  if length(t) not between 10 and 13 then return jsonb_build_object('error','Revisá el celular, con código de área.'); end if;
  if length(d) < 6 then return jsonb_build_object('error','Escribí la dirección completa.'); end if;
  select * into z from public.zonas_guardia x where x.partido = p->>'partido' and x.localidad = p->>'localidad' and x.activa;
  if z.localidad is null then return jsonb_build_object('error','Todavía no llegamos a esa zona.'); end if;
  if (p->>'acepta') is distinct from 'true' then return jsonb_build_object('error','Tenés que aceptar las condiciones.'); end if;
  v := privado.viaje(z.minutos, a.guardia_salida);
  perform set_config('microfix.quien', 'Cliente', true);
  insert into public.turnos(user_id, guardia, cliente_nombre, cliente_tel, servicio, tipo, marca, modelo, detalle, inicio, minutos, sena, precio_inicial, condiciones, retiro, viaje_desde, viaje_hasta)
  values (a.user_id, true, n, t, 'Guardia 24 h: equipo mojado', 'Limpieza química', left(p->>'marca',40), coalesce(nullif(left(trim(p->>'modelo'),80),''),'Modelo a confirmar'), left(p->>'detalle',400), now(), 60, a.guardia_precio, a.guardia_precio,
    a.guardia_condiciones || E'\n• TIEMPOS: retiro estimado entre ' || v[1] || ' y ' || v[2] || ' minutos después de confirmar el pago, según el tránsito.' || coalesce(' ' || nullif(a.guardia_demora,'') || '.', ''),
    'Retirar: ' || d || ', ' || z.localidad || case when z.partido = 'CABA' then ', CABA' else ', Buenos Aires' end, v[1], v[2]) returning codigo into v_cod;
  return jsonb_build_object('codigo', v_cod);
end $$;
create or replace function public.ver_guardia(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('estado', case when t.estado = 'Reservado' and t.created_at < now() - interval '24 hours' then 'Vencido' else t.estado end, 'precio', t.sena, 'equipo', trim(concat_ws(' ',t.marca,t.modelo)), 'direccion', t.retiro, 'nombre', t.cliente_nombre, 'motivo', t.motivo, 'condiciones', t.condiciones, 'pagado', t.mp_pagado is not null, 'viaje', case when t.viaje_desde is not null then jsonb_build_array(t.viaje_desde, t.viaje_hasta) end, 'demora', a.guardia_demora,
    'alias', case when t.estado = 'Reservado' then a.alias_pago end, 'titular', case when t.estado = 'Reservado' then a.titular end, 'mp', a.mp_activo, 'contacto', n.telefono, 'numero', case when t.estado in ('A confirmar','Confirmado') then a.guardia_telefono end)
  from public.turnos t join public.agenda a on a.user_id = t.user_id left join public.negocio n on n.user_id = t.user_id where length(p_codigo) = 32 and t.codigo = p_codigo and t.guardia $$;
-- Cambio de guardia: lo puede hacer recepción, pero solo con números que cargó el gerente. Sin teléfono, la guardia se apaga
create or replace function public.tomar_guardia(p_telefono text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare g jsonb;
begin
  if not privado.recepcion() then raise exception 'No tenés permiso para cambiar la guardia.'; end if;
  if p_telefono is not null then
    select x into g from public.agenda a, jsonb_array_elements(a.guardias) x where a.user_id = privado.negocio() and x->>'telefono' = p_telefono limit 1;
    if g is null then raise exception 'Ese número no está en la lista de guardias.'; end if;
  end if;
  update public.agenda set guardia_activa = p_telefono is not null, guardia_telefono = coalesce(p_telefono, guardia_telefono) where user_id = privado.negocio();
  return coalesce(g, '{}'::jsonb);
end $$;
revoke execute on function public.tomar_guardia(text) from public, anon;
grant execute on function public.tomar_guardia(text) to authenticated;
revoke execute on function privado.viaje(int, int, timestamptz) from public;
notify pgrst, 'reload schema';
commit;
