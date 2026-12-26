-- MICROFIX: guardia 24 h para equipos mojados y cobro con Mercado Pago. Va DESPUÉS de envios.sql.
begin;
alter table public.agenda add column if not exists guardia_activa boolean not null default false;
alter table public.agenda add column if not exists guardia_precio numeric not null default 199000 check (guardia_precio > 0);
alter table public.agenda add column if not exists guardia_telefono text;
alter table public.agenda add column if not exists guardia_zonas text not null default 'Quilmes, Bernal, Ezpeleta, Berazategui';
alter table public.agenda add column if not exists guardia_condiciones text not null default E'• QUÉ PAGÁS: retiro a domicilio, apertura del equipo, limpieza química de la placa, secado, prueba de encendido e informe con el resultado. Es mano de obra y materiales de limpieza.\n• QUÉ NO PROMETEMOS: contratás un trabajo hecho con cuidado, no un resultado. El líquido puede haber dañado antes el procesador (CPU), la memoria, la placa, la pantalla o la batería, y esa falla puede verse en el momento o días después. La limpieza no repara esas partes ni asegura recuperar tus datos.\n• POR QUÉ SE COBRA IGUAL: si la placa resulta irreparable, la apertura y la limpieza ya se hicieron y ese es el servicio que pagaste. Te devolvemos el equipo con el informe.\n• SIN GARANTÍA DE FUNCIONAMIENTO: por ser una urgencia sobre un equipo ya dañado, no incluye los 30 días de corrección sin cargo del artículo 23 de la Ley 24.240.\n• DE QUÉ SÍ RESPONDEMOS: de hacer el trabajo completo y de cualquier daño que causemos nosotros al trasladarlo o abrirlo.\n• ARREGLOS APARTE: cambiar piezas o reparar la placa no está incluido. Si hace falta, te pasamos un presupuesto y no avanzamos sin tu OK.\n• SI TE ARREPENTÍS: antes de que empecemos el trabajo, te devolvemos todo. Una vez hecha la limpieza, el servicio ya fue prestado y no se devuelve.';
alter table public.agenda add column if not exists guardia_demora text;
alter table public.negocio add column if not exists titular_legal text, add column if not exists cuit text;
alter table public.agenda add column if not exists mp_activo boolean not null default false;
alter table public.turnos add column if not exists guardia boolean not null default false;
alter table public.turnos add column if not exists mp_orden text unique, add column if not exists mp_url text, add column if not exists mp_pagado timestamptz;

-- La guardia tiene precio propio y no ocupa lugar en la agenda del taller
create or replace function privado.precio_en_turno() returns trigger language plpgsql security definer set search_path = '' as $$
declare l public.precios;
begin
  if new.guardia or (tg_op = 'UPDATE' and (new.marca, new.modelo) is not distinct from (old.marca, old.modelo)) then return new; end if;
  l := privado.precio_de(new.user_id, new.tipo, new.marca, new.modelo);
  new.precio_inicial := coalesce(case when new.detalle like '%Calidad superior%' then l.precio_mejor end, l.precio, (select s.precio_inicial from public.servicios s where s.id = new.servicio_id));
  return new;
end $$;
create or replace function privado.ocupados(p_negocio uuid, p_inicio timestamptz, p_minutos int, p_excepto uuid default null) returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from public.turnos t join public.agenda a on a.user_id = t.user_id
  where t.user_id = p_negocio and not t.guardia and t.id is distinct from p_excepto
    and (t.estado in ('A confirmar','Confirmado') or (t.estado = 'Reservado' and t.created_at > now() - make_interval(mins => a.minutos_espera)))
    and t.inicio < p_inicio + make_interval(mins => p_minutos) and t.inicio + make_interval(mins => t.minutos) > p_inicio $$;
create or replace function privado.sena_turno() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'Confirmado' and old.estado = 'A confirmar' and new.sena > 0 and new.comprobante is not null and new.mp_pagado is null then
    insert into public.cobros(user_id, turno_id, tipo, concepto, monto, medio, creado_por, quien) values (new.user_id, new.id, 'Ingreso', case when new.guardia then 'Guardia 24 h: ' else 'Seña de turno: ' end || coalesce(new.cliente_nombre,''), new.sena, 'Transferencia', auth.uid(), privado.mi_nombre());
  end if;
  if new.reparacion_id is not null and old.reparacion_id is null then update public.cobros set reparacion_id = new.reparacion_id where turno_id = new.id; end if;
  return null;
end $$;

create or replace function public.opciones_guardia() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('activa', a.guardia_activa and coalesce(a.guardia_telefono,'') <> '', 'precio', a.guardia_precio, 'zonas', a.guardia_zonas, 'condiciones', a.guardia_condiciones, 'demora', a.guardia_demora, 'telefono', n.telefono, 'titular_legal', n.titular_legal, 'cuit', n.cuit, 'direccion', n.direccion)
  from public.agenda a left join public.negocio n on n.user_id = a.user_id where a.user_id = privado.negocio_publico() $$;
create or replace function public.pedir_guardia(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.agenda; v_cod text; t text := regexp_replace(coalesce(p->>'telefono',''),'\D','','g'); n text := left(trim(coalesce(p->>'nombre','')),80); d text := left(trim(coalesce(p->>'direccion','')),160); z text := trim(coalesce(p->>'zona',''));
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
  if not exists (select 1 from regexp_split_to_table(a.guardia_zonas, '\s*,\s*') x where x = z) then return jsonb_build_object('error','Todavía no llegamos a esa zona.'); end if;
  if (p->>'acepta') is distinct from 'true' then return jsonb_build_object('error','Tenés que aceptar las condiciones.'); end if;
  perform set_config('microfix.quien', 'Cliente', true);
  insert into public.turnos(user_id, guardia, cliente_nombre, cliente_tel, servicio, tipo, marca, modelo, detalle, inicio, minutos, sena, precio_inicial, condiciones, retiro)
  values (a.user_id, true, n, t, 'Guardia 24 h: equipo mojado', 'Limpieza química', left(p->>'marca',40), coalesce(nullif(left(trim(p->>'modelo'),80),''),'Modelo a confirmar'), left(p->>'detalle',400), now(), 60, a.guardia_precio, a.guardia_precio, a.guardia_condiciones || coalesce(E'\n• TIEMPO ESTIMADO: ' || nullif(a.guardia_demora,''), ''), 'Retirar: ' || d || ', ' || z) returning codigo into v_cod;
  return jsonb_build_object('codigo', v_cod);
end $$;
create or replace function public.informar_guardia(p_codigo text, p_ruta text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if length(p_codigo) <> 32 or p_ruta not like p_codigo || '/%' or not exists (select 1 from storage.objects where bucket_id = 'comprobantes' and name = p_ruta) then return false; end if;
  perform set_config('microfix.quien', 'Cliente', true);
  update public.turnos set estado = 'A confirmar', comprobante = p_ruta where codigo = p_codigo and guardia and estado = 'Reservado' and created_at > now() - interval '24 hours';
  return found;
end $$;
-- El número de guardia aparece recién con el comprobante cargado o el pago acreditado
create or replace function public.ver_guardia(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('estado', case when t.estado = 'Reservado' and t.created_at < now() - interval '24 hours' then 'Vencido' else t.estado end, 'precio', t.sena, 'equipo', trim(concat_ws(' ',t.marca,t.modelo)), 'direccion', t.retiro, 'nombre', t.cliente_nombre, 'motivo', t.motivo, 'condiciones', t.condiciones, 'pagado', t.mp_pagado is not null,
    'alias', case when t.estado = 'Reservado' then a.alias_pago end, 'titular', case when t.estado = 'Reservado' then a.titular end, 'mp', a.mp_activo, 'contacto', n.telefono, 'numero', case when t.estado in ('A confirmar','Confirmado') then a.guardia_telefono end)
  from public.turnos t join public.agenda a on a.user_id = t.user_id left join public.negocio n on n.user_id = t.user_id where length(p_codigo) = 32 and t.codigo = p_codigo and t.guardia $$;

-- Mercado Pago: lo usa solo la función del servidor. El monto sale de la base, nunca del navegador
create or replace function public.mp_datos(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('codigo', t.codigo, 'monto', t.sena, 'titulo', case when t.guardia then t.servicio else 'Seña: ' || t.servicio end, 'guardia', t.guardia, 'orden', t.mp_orden, 'url', t.mp_url, 'pagado', t.mp_pagado is not null,
    'pagable', t.estado = 'Reservado' and t.sena > 0 and a.mp_activo and t.created_at > now() - case when t.guardia then interval '24 hours' else make_interval(mins => a.minutos_espera) end)
  from public.turnos t join public.agenda a on a.user_id = t.user_id where length(p_codigo) = 32 and t.codigo = p_codigo $$;
create or replace function public.mp_guardar(p_codigo text, p_orden text, p_url text) returns void language sql security definer set search_path = '' as $$ update public.turnos set mp_orden = p_orden, mp_url = p_url where codigo = p_codigo and mp_pagado is null $$;
create or replace function public.mp_pagado(p_orden text, p_monto numeric) returns boolean language plpgsql security definer set search_path = '' as $$
declare t public.turnos;
begin
  select * into t from public.turnos where mp_orden = p_orden for update;
  if not found or p_monto < t.sena then return false; end if;
  if t.mp_pagado is not null then return true; end if;
  perform set_config('microfix.quien', 'Cliente', true);
  update public.turnos set mp_pagado = now(), estado = case when estado in ('Reservado','A confirmar') then case when guardia then 'Confirmado' else 'A confirmar' end else estado end where id = t.id;
  insert into public.cobros(user_id, turno_id, reparacion_id, tipo, concepto, monto, medio, creado_por, quien)
  values (t.user_id, t.id, t.reparacion_id, 'Ingreso', case when t.guardia then 'Guardia 24 h: ' else 'Seña de turno: ' end || coalesce(t.cliente_nombre,''), p_monto, 'Mercado Pago', t.user_id, 'Mercado Pago');
  return true;
end $$;
create or replace function public.ver_turno(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('servicio',t.servicio,'equipo',trim(concat_ws(' ',t.marca,t.modelo)),'inicio',t.inicio,'minutos',t.minutos,'sena',t.sena,'precio_inicial',t.precio_inicial,'condiciones',t.condiciones,'motivo',t.motivo,'retiro',t.retiro,'retiro_km',a.retiro_km,
    'retira_desde',t.retira_desde,'retira_hasta',t.retira_hasta,'entrega_desde',t.entrega_desde,'entrega_hasta',t.entrega_hasta,'mp',a.mp_activo,'pagado',t.mp_pagado is not null,
    'estado', case when t.estado = 'Reservado' and t.created_at < now() - make_interval(mins => a.minutos_espera) then 'Vencido' else t.estado end,
    'vence', t.created_at + make_interval(mins => a.minutos_espera), 'alias', case when t.estado = 'Reservado' then a.alias_pago end, 'titular', case when t.estado = 'Reservado' then a.titular end,
    'nombre', coalesce(n.nombre,'Microfix'), 'direccion', n.direccion, 'telefono', n.telefono)
  from public.turnos t join public.agenda a on a.user_id = t.user_id left join public.negocio n on n.user_id = t.user_id where length(p_codigo) = 32 and t.codigo = p_codigo and not t.guardia $$;
revoke execute on function public.mp_datos(text), public.mp_guardar(text, text, text), public.mp_pagado(text, numeric) from public, anon, authenticated;
grant execute on function public.mp_datos(text), public.mp_guardar(text, text, text), public.mp_pagado(text, numeric) to service_role;
revoke execute on function public.opciones_guardia(), public.pedir_guardia(jsonb), public.informar_guardia(text, text), public.ver_guardia(text) from public;
grant execute on function public.opciones_guardia(), public.pedir_guardia(jsonb), public.informar_guardia(text, text), public.ver_guardia(text) to anon, authenticated;

-- Botón de arrepentimiento (Disposición 954/2025): sin registro previo y con número en el momento
create table if not exists public.arrepentimientos (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), numero text not null unique default 'ARR-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)),
  nombre text not null, telefono text not null, detalle text, turno_id uuid references public.turnos(id) on delete set null, estado text not null default 'Pendiente' check (estado in ('Pendiente','Devuelto','No corresponde')), respuesta text, created_at timestamptz not null default now(), resuelto timestamptz
);
create index if not exists arrepentimientos_turno on public.arrepentimientos(turno_id);
create index if not exists arrepentimientos_estado on public.arrepentimientos(user_id, estado);
alter table public.arrepentimientos enable row level security;
revoke all on public.arrepentimientos from anon, authenticated;
grant select on public.arrepentimientos to authenticated;
drop policy if exists "ver" on public.arrepentimientos;
create policy "ver" on public.arrepentimientos for select to authenticated using (user_id = (select privado.negocio()) and ((select privado.ve_turnos()) or (select privado.recepcion())));
create or replace function public.pedir_arrepentimiento(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_neg uuid := privado.negocio_publico(); n text := left(trim(coalesce(p->>'nombre','')),80); t text := regexp_replace(coalesce(p->>'telefono',''),'\D','','g'); c text := coalesce(p->>'codigo',''); v_num text;
  h json := nullif(current_setting('request.headers', true),'')::json; v_ip text := 'arrep ' || coalesce(h->>'cf-connecting-ip', trim(split_part(h->>'x-forwarded-for', ',', -1)), '?');
begin
  if (select count(*) from public.consultas_publicas q where q.ip = v_ip and q.momento > now() - interval '1 hour') >= 6 then return jsonb_build_object('error','Hubo muchos intentos. Escribinos por WhatsApp.'); end if;
  insert into public.consultas_publicas(ip) values (v_ip);
  if v_neg is null or length(n) < 3 or length(t) not between 10 and 13 then return jsonb_build_object('error','Completá tu nombre y tu celular con código de área.'); end if;
  perform set_config('microfix.quien', 'Cliente', true);
  insert into public.arrepentimientos(user_id, nombre, telefono, detalle, turno_id) values (v_neg, n, t, left(p->>'detalle',500), (select x.id from public.turnos x where length(c) = 32 and x.codigo = c)) returning numero into v_num;
  return jsonb_build_object('numero', v_num);
end $$;
create or replace function public.resolver_arrepentimiento(p_id uuid, p_devuelto boolean, p_respuesta text) returns void language plpgsql security definer set search_path = '' as $$
declare a public.arrepentimientos;
begin
  if not privado.recepcion() then raise exception 'No tenés permiso para esto.'; end if;
  if length(trim(coalesce(p_respuesta,''))) < 3 then raise exception 'Escribí qué se le contestó.'; end if;
  update public.arrepentimientos set estado = case when p_devuelto then 'Devuelto' else 'No corresponde' end, respuesta = left(p_respuesta,500), resuelto = now() where id = p_id and user_id = privado.negocio() and estado = 'Pendiente' returning * into a;
  if a.id is null then raise exception 'Ese pedido ya fue resuelto.'; end if;
  if p_devuelto then update public.turnos set estado = 'Cancelado', motivo = 'Arrepentimiento ' || a.numero where id = a.turno_id and estado in ('Reservado','A confirmar','Confirmado'); end if;
end $$;
drop trigger if exists registrar on public.arrepentimientos;
create trigger registrar after insert or update or delete on public.arrepentimientos for each row execute function privado.registrar();
revoke execute on function public.pedir_arrepentimiento(jsonb), public.resolver_arrepentimiento(uuid, boolean, text) from public, anon;
grant execute on function public.pedir_arrepentimiento(jsonb) to anon, authenticated;
grant execute on function public.resolver_arrepentimiento(uuid, boolean, text) to authenticated;
notify pgrst, 'reload schema';
commit;
