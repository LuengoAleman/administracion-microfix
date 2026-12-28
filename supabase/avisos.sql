-- Avisos con sonido, compras con seguimiento, proveedores y guardia que cobra primero. Va DESPUÉS de empresa.sql.
-- Para que los avisos lleguen con la app cerrada: publicar la función "avisar" y cargar su dirección, una sola vez:
--   insert into privado.ajustes values ('url_avisar','https://TU-PROYECTO.supabase.co/functions/v1/avisar') on conflict (clave) do update set valor = excluded.valor;
begin;
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net; end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then create extension if not exists pg_cron; end if;
end $$;

-- 1) Avisos: uno por persona. El nivel define el sonido
create table if not exists public.avisos (
  id bigint generated always as identity primary key, user_id uuid not null references auth.users(id) on delete cascade, para uuid not null references auth.users(id) on delete cascade,
  nivel text not null check (nivel in ('urgente','compra','tarea','info')), titulo text not null, texto text not null default '', tab text, clave text not null,
  created_at timestamptz not null default now(), leido timestamptz, enviado timestamptz, unique (para, clave)
);
create index if not exists avisos_para on public.avisos (para, id desc);
create index if not exists avisos_por_enviar on public.avisos (id) where enviado is null;
alter table public.avisos enable row level security;
revoke all on public.avisos from anon, authenticated;
grant select, update (leido) on public.avisos to authenticated;
drop policy if exists "ver" on public.avisos; drop policy if exists "leer" on public.avisos;
create policy "ver" on public.avisos for select to authenticated using (para = (select auth.uid()) and user_id = (select privado.negocio()));
create policy "leer" on public.avisos for update to authenticated using (para = (select auth.uid()) and user_id = (select privado.negocio())) with check (para = (select auth.uid()));

-- Dispositivos que aceptaron recibir avisos. Solo servicios de notificaciones conocidos
create table if not exists public.dispositivos (
  endpoint text primary key check (length(endpoint) < 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'),
  persona uuid not null references auth.users(id) on delete cascade, p256dh text not null check (length(p256dh) < 200), auth text not null check (length(auth) < 100), created_at timestamptz not null default now()
);
alter table public.dispositivos enable row level security;
revoke all on public.dispositivos from anon, authenticated;
create or replace function public.guardar_dispositivo(p_endpoint text, p_p256dh text, p_auth text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or (privado.acceso()).id is null then raise exception 'No tenés acceso.'; end if;
  insert into public.dispositivos(endpoint, persona, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth)
    on conflict (endpoint) do update set persona = excluded.persona, p256dh = excluded.p256dh, auth = excluded.auth;
  delete from public.dispositivos d where d.persona = auth.uid() and d.endpoint not in (select x.endpoint from public.dispositivos x where x.persona = auth.uid() order by x.created_at desc limit 8);
end $$;
create or replace function public.quitar_dispositivo(p_endpoint text) returns void language sql security definer set search_path = '' as $$ delete from public.dispositivos where endpoint = p_endpoint and persona = auth.uid() $$;

create table if not exists privado.ajustes (clave text primary key, valor text not null);
create table if not exists privado.push_claves (id int primary key default 1 check (id = 1), publica text not null, privada text not null);
revoke all on privado.ajustes, privado.push_claves from public, anon, authenticated;
-- Las usa solo la función del servidor
create or replace function public.push_claves(p_publica text default null, p_privada text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if p_publica is not null and p_privada is not null then insert into privado.push_claves(publica, privada) values (p_publica, p_privada) on conflict do nothing; end if;
  return (select jsonb_build_object('publica', k.publica, 'privada', k.privada) from privado.push_claves k);
end $$;
create or replace function public.push_pendientes() returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  with m as (update public.avisos a set enviado = now() where a.id in (select x.id from public.avisos x where x.enviado is null order by x.id limit 100 for update skip locked) returning a.*)
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'nivel', m.nivel, 'titulo', m.titulo, 'texto', m.texto, 'tab', m.tab, 'endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth)), '[]') into v
  from m join public.dispositivos d on d.persona = m.para join public.equipo e on e.user_id = m.para and e.activo where m.created_at > now() - interval '15 minutes' and m.leido is null;
  return v;
end $$;
create or replace function public.push_vencidos(p_endpoints text[]) returns void language sql security definer set search_path = '' as $$ delete from public.dispositivos where endpoint = any(p_endpoints) $$;
revoke execute on function public.push_claves(text, text), public.push_pendientes(), public.push_vencidos(text[]) from public, anon, authenticated;
grant execute on function public.push_claves(text, text), public.push_pendientes(), public.push_vencidos(text[]) to service_role;
revoke execute on function public.guardar_dispositivo(text, text, text), public.quitar_dispositivo(text) from public, anon;
grant execute on function public.guardar_dispositivo(text, text, text), public.quitar_dispositivo(text) to authenticated;

-- Avisar nunca frena el trabajo: si algo falla, la orden o la compra se guardan igual
create or replace function privado.avisar(p_negocio uuid, p_para uuid, p_nivel text, p_titulo text, p_texto text, p_tab text, p_clave text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_para is null or p_para is not distinct from auth.uid() then return; end if;
  insert into public.avisos(user_id, para, nivel, titulo, texto, tab, clave)
    select p_negocio, e.user_id, p_nivel, left(p_titulo,120), left(coalesce(p_texto,''),200), p_tab, p_clave from public.equipo e where e.user_id = p_para and e.dueno_id = p_negocio and e.activo
    on conflict (para, clave) do nothing;
exception when others then raise warning 'aviso: %', sqlerrm;
end $$;
create or replace function privado.avisar_a(p_negocio uuid, p_permiso text, p_nivel text, p_titulo text, p_texto text, p_tab text, p_clave text) returns void language plpgsql security definer set search_path = '' as $$
declare x uuid;
begin
  for x in select e.user_id from public.equipo e where e.dueno_id = p_negocio and e.activo and e.user_id is not null and (e.rol = 'gerente' or p_permiso = any(coalesce(e.permisos, privado.permisos_rol(e.rol)))) loop
    perform privado.avisar(p_negocio, x, p_nivel, p_titulo, p_texto, p_tab, p_clave);
  end loop;
end $$;
create or replace function privado.persona_de(p_negocio uuid, p_operario uuid) returns uuid language sql stable security definer set search_path = '' as $$ select e.user_id from public.equipo e where e.dueno_id = p_negocio and e.operario_id = p_operario and e.activo limit 1 $$;
-- El técnico de turno, por su teléfono
create or replace function privado.de_guardia(p_negocio uuid) returns uuid language sql stable security definer set search_path = '' as $$
  select privado.persona_de(p_negocio, o.id) from public.agenda a join public.operarios o on o.user_id = a.user_id and right(regexp_replace(coalesce(o.telefono,''),'\D','','g'),10) = right(regexp_replace(a.guardia_telefono,'\D','','g'),10)
  where a.user_id = p_negocio and length(regexp_replace(coalesce(a.guardia_telefono,''),'\D','','g')) >= 10 limit 1 $$;

create or replace function privado.avisos_orden() returns trigger language plpgsql security definer set search_path = '' as $$
declare v text := new.nro_orden || ' · ' || trim(concat_ws(' ', new.marca, new.modelo)); tec uuid := privado.persona_de(new.user_id, new.operario_id); nueva boolean := tg_op = 'INSERT';
begin
  if new.operario_id is not null and new.estado in ('Ingresado','Diagnosticando','Presupuestado','En reparación') and (nueva or new.operario_id is distinct from old.operario_id) then
    perform privado.avisar(new.user_id, tec, 'tarea', 'Tenés una tarea nueva', v || ' · ' || coalesce(new.tipo,''), 'tareas', 'orden-' || new.id || '-asignada-' || new.operario_id);
  end if;
  if nueva then return null; end if;
  if new.presupuesto_estado is distinct from old.presupuesto_estado then
    if new.presupuesto_estado = 'Aceptado' then
      perform privado.avisar(new.user_id, tec, 'tarea', 'Aceptaron el presupuesto', v || ': ya podés repararlo', 'tareas', 'orden-' || new.id || '-aceptado');
      perform privado.avisar_a(new.user_id, 'recepcion', 'info', 'Aceptaron el presupuesto', v, 'reps', 'orden-' || new.id || '-aceptado');
    elsif new.presupuesto_estado = 'Rechazado' then
      perform privado.avisar_a(new.user_id, 'recepcion', 'tarea', 'Rechazaron el presupuesto', v || ': coordiná el retiro', 'reps', 'orden-' || new.id || '-rechazado');
    end if;
  end if;
  if new.estado is distinct from old.estado and new.estado in ('Presupuestado','Listo','Sin solución') then
    perform privado.avisar_a(new.user_id, 'recepcion', 'info', case new.estado when 'Presupuestado' then 'Hay un presupuesto para avisar' when 'Listo' then 'Equipo reparado' else 'Equipo irreparable' end, v || ': avisale al cliente', 'reps', 'orden-' || new.id || '-' || new.estado || '-' || to_char(now(),'YYYYMMDDHH24MI'));
  end if;
  return null;
end $$;
drop trigger if exists zz_avisos on public.reparaciones;
create trigger zz_avisos after insert or update on public.reparaciones for each row execute function privado.avisos_orden();

create or replace function privado.avisos_turno() returns trigger language plpgsql security definer set search_path = '' as $$
declare v text := trim(concat_ws(' ', new.marca, new.modelo)); cuando text := to_char(new.inicio at time zone 'America/Argentina/Buenos_Aires', 'DD/MM HH24:MI'); tec uuid;
begin
  if new.guardia then
    if new.estado is distinct from old.estado and old.estado = 'Reservado' and new.estado in ('A confirmar','Confirmado') then
      perform privado.avisar_a(new.user_id, 'turnos', 'urgente', '🚨 Guardia: equipo mojado', case when new.estado = 'Confirmado' then 'Pago acreditado. ' else 'Revisá el comprobante. ' end || v, 'guardia', 'guardia-' || new.id || '-pago');
      perform privado.avisar(new.user_id, privado.de_guardia(new.user_id), 'urgente', '🚨 Guardia: equipo mojado', 'El cliente ya tiene tu número. ' || v, 'tareas', 'guardia-' || new.id || '-pago');
    end if;
    if new.guardia_completa and not old.guardia_completa then
      perform privado.avisar_a(new.user_id, 'turnos', 'urgente', '🚨 Guardia: ya cargó la dirección', new.retiro, 'guardia', 'guardia-' || new.id || '-direccion');
      perform privado.avisar(new.user_id, privado.de_guardia(new.user_id), 'urgente', '🚨 Guardia: ya cargó la dirección', new.retiro, 'tareas', 'guardia-' || new.id || '-direccion');
    end if;
    if new.reparacion_id is not null and old.reparacion_id is null then
      perform privado.avisar(new.user_id, (select privado.persona_de(new.user_id, r.operario_id) from public.reparaciones r where r.id = new.reparacion_id), 'urgente', '🚨 Guardia: informe antes de 24 horas', v || ' ya está en el taller', 'tareas', 'guardia-' || new.id || '-taller');
    end if;
    return null;
  end if;
  if new.estado is distinct from old.estado and new.estado = 'A confirmar' then
    perform privado.avisar_a(new.user_id, 'turnos', case when new.inicio < now() + interval '4 hours' then 'urgente' else 'tarea' end, case when new.inicio < now() + interval '4 hours' then '⚡ Servicio rápido: turno en el día' else 'Turno para confirmar' end, cuando || ' · ' || coalesce(new.servicio,'') || ' · ' || v, 'agenda', 'turno-' || new.id || '-confirmar');
  elsif new.estado is distinct from old.estado and new.estado = 'Confirmado' then
    tec := privado.persona_de(new.user_id, new.operario_id);
    perform privado.avisar(new.user_id, tec, case when new.inicio < now() + interval '4 hours' then 'urgente' else 'info' end, case when new.inicio < now() + interval '4 hours' then '⚡ Servicio rápido en camino' else 'Te asignaron un turno' end, cuando || ' · ' || coalesce(new.servicio,'') || ' · ' || v, 'tareas', 'turno-' || new.id || '-asignado');
  end if;
  return null;
end $$;

-- 2) Compras: fechas, reintentos y a quién se le consultó
alter table public.compras add column if not exists pedido_el timestamptz, add column if not exists recibido_el timestamptz, add column if not exists recordar_el timestamptz,
  add column if not exists intentos int not null default 0, add column if not exists consultados jsonb not null default '[]' check (jsonb_typeof(consultados) = 'array' and length(consultados::text) < 6000);
alter table public.compras drop constraint if exists compras_estado_check;
alter table public.compras add constraint compras_estado_check check (estado in ('Pendiente','Pedido','Recibido','No se consigue','Cancelada'));
create or replace function privado.compra_fechas() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'Pedido' and old.estado <> 'Pedido' then new.pedido_el := now(); end if;
  if new.estado = 'Recibido' and old.estado <> 'Recibido' then new.recibido_el := now(); end if;
  if new.estado = 'No se consigue' and new.recordar_el is distinct from old.recordar_el then new.intentos := old.intentos + 1; end if;
  if new.estado in ('Pedido','Recibido','Cancelada') then new.recordar_el := null; end if;
  return new;
end $$;
drop trigger if exists compra_fechas on public.compras;
create trigger compra_fechas before update on public.compras for each row execute function privado.compra_fechas();
create or replace function privado.avisos_compra() returns trigger language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones; v text := new.descripcion;
begin
  if tg_op = 'INSERT' then
    if new.estado = 'Pendiente' then perform privado.avisar_a(new.user_id, 'compras', 'compra', 'Falta comprar un repuesto', v, 'compras', 'compra-' || new.id || '-nueva'); end if;
    return null;
  end if;
  if new.estado is not distinct from old.estado or new.reparacion_id is null or new.estado not in ('Recibido','No se consigue','Cancelada') then return null; end if;
  select * into r from public.reparaciones where id = new.reparacion_id;
  perform privado.avisar(new.user_id, privado.persona_de(new.user_id, r.operario_id), case when new.estado = 'Recibido' then 'tarea' else 'info' end,
    case new.estado when 'Recibido' then 'Llegó tu repuesto' when 'Cancelada' then 'No se compra el repuesto' else 'El repuesto no se consigue por ahora' end, v || ' · ' || r.nro_orden, 'tareas', 'compra-' || new.id || '-' || new.estado || '-' || new.intentos);
  if new.estado = 'Cancelada' then perform privado.avisar_a(new.user_id, 'recepcion', 'tarea', 'Avisale al cliente: no se consigue el repuesto', r.nro_orden || ' · ' || v, 'reps', 'compra-' || new.id || '-cancelada'); end if;
  return null;
end $$;
drop trigger if exists zz_avisos on public.compras;
create trigger zz_avisos after insert or update on public.compras for each row execute function privado.avisos_compra();

-- 3) Proveedores: los carga el gerente, los usa quien compra
create table if not exists public.proveedores (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default privado.negocio() references auth.users(id),
  nombre text not null check (length(btrim(nombre)) between 2 and 60), telefono text check (telefono ~ '^\d{10}$'), web text check (web ~ '^https://[^\s"<>]+$' and length(web) < 500),
  buscar text check (buscar ~ '^https://[^\s"<>]+$' and buscar like '%{repuesto%' and length(buscar) < 600), categorias text[] not null default '{}', notas text check (length(notas) <= 300), activo boolean not null default true, created_at timestamptz not null default now()
);
create unique index if not exists proveedores_unico on public.proveedores (user_id, lower(nombre));
alter table public.proveedores enable row level security;
revoke all on public.proveedores from anon, authenticated;
grant select, insert, update, delete on public.proveedores to authenticated;
drop policy if exists "ver" on public.proveedores; drop policy if exists "crear" on public.proveedores; drop policy if exists "editar" on public.proveedores; drop policy if exists "borrar" on public.proveedores;
create policy "ver" on public.proveedores for select to authenticated using (user_id = (select privado.negocio()) and (select privado.puede('compras')));
create policy "crear" on public.proveedores for insert to authenticated with check (user_id = (select privado.negocio()) and (select privado.es_gerente()));
create policy "editar" on public.proveedores for update to authenticated using (user_id = (select privado.negocio()) and (select privado.es_gerente())) with check (user_id = (select privado.negocio()));
create policy "borrar" on public.proveedores for delete to authenticated using (user_id = (select privado.negocio()) and (select privado.es_gerente()));
drop trigger if exists registrar on public.proveedores;
create trigger registrar after insert or update or delete on public.proveedores for each row execute function privado.registrar();

-- 4) Guardia: primero el pago; la dirección exacta y el equipo se completan después
alter table public.turnos add column if not exists guardia_completa boolean not null default true;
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
  if d <> '' and length(d) < 6 then return jsonb_build_object('error','Escribí la dirección completa.'); end if;
  select * into z from public.zonas_guardia x where x.user_id = a.user_id and x.partido = p->>'partido' and x.localidad = p->>'localidad' and x.activa;
  if z.localidad is null then return jsonb_build_object('error','Todavía no llegamos a esa zona.'); end if;
  if (p->>'acepta') is distinct from 'true' then return jsonb_build_object('error','Tenés que aceptar las condiciones.'); end if;
  v := privado.viaje(z.minutos, a.guardia_salida);
  perform set_config('microfix.quien', 'Cliente', true);
  insert into public.turnos(user_id, guardia, cliente_nombre, cliente_tel, servicio, tipo, marca, modelo, detalle, inicio, minutos, sena, precio_inicial, condiciones, retiro, viaje_desde, viaje_hasta, guardia_completa)
  values (a.user_id, true, n, t, 'Guardia 24 h: equipo mojado', 'Limpieza química', left(p->>'marca',40), coalesce(nullif(left(trim(p->>'modelo'),80),''),'Modelo a confirmar'), left(p->>'detalle',400), now(), 60, a.guardia_precio, a.guardia_precio,
    a.guardia_condiciones || E'\n• TIEMPOS: retiro estimado entre ' || v[1] || ' y ' || v[2] || ' minutos después de confirmar el pago, según el tránsito.' || coalesce(' ' || nullif(a.guardia_demora,'') || '.', ''),
    'Retirar: ' || case when d <> '' then d || ', ' else '' end || z.localidad || case when z.partido = 'CABA' then ', CABA' else ', Buenos Aires' end, v[1], v[2], d <> '') returning codigo into v_cod;
  return jsonb_build_object('codigo', v_cod);
end $$;
create or replace function public.ver_guardia(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('estado', case when t.estado = 'Reservado' and t.created_at < now() - interval '24 hours' then 'Vencido' else t.estado end, 'precio', t.sena, 'equipo', trim(concat_ws(' ',t.marca,t.modelo)), 'direccion', t.retiro, 'nombre', t.cliente_nombre, 'motivo', t.motivo, 'condiciones', t.condiciones, 'pagado', t.mp_pagado is not null, 'viaje', case when t.viaje_desde is not null then jsonb_build_array(t.viaje_desde, t.viaje_hasta) end, 'demora', a.guardia_demora, 'completo', t.guardia_completa,
    'alias', case when t.estado = 'Reservado' then a.alias_pago end, 'titular', case when t.estado = 'Reservado' then a.titular end, 'mp', a.mp_activo, 'contacto', n.telefono, 'numero', case when t.estado in ('A confirmar','Confirmado') then a.guardia_telefono end)
  from public.turnos t join public.agenda a on a.user_id = t.user_id left join public.negocio n on n.user_id = t.user_id where length(p_codigo) = 32 and t.codigo = p_codigo and t.guardia $$;
create or replace function public.completar_guardia(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare d text := left(trim(coalesce(p->>'direccion','')),160);
begin
  if length(coalesce(p->>'codigo','')) <> 32 then return jsonb_build_object('error','No encontramos este pedido.'); end if;
  if length(d) < 6 then return jsonb_build_object('error','Escribí la dirección completa.'); end if;
  perform set_config('microfix.quien', 'Cliente', true);
  update public.turnos t set retiro = 'Retirar: ' || d || ', ' || substr(t.retiro, 10), marca = coalesce(nullif(left(trim(p->>'marca'),40),''), t.marca), modelo = coalesce(nullif(left(trim(p->>'modelo'),80),''), t.modelo),
    detalle = coalesce(nullif(left(trim(p->>'detalle'),400),''), t.detalle), guardia_completa = true
  where t.codigo = p->>'codigo' and t.guardia and not t.guardia_completa and t.estado in ('A confirmar','Confirmado') and t.reparacion_id is null;
  if not found then return jsonb_build_object('error','Estos datos ya no se pueden cambiar desde acá. Llamá a la guardia.'); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke execute on function public.completar_guardia(jsonb) from public;
grant execute on function public.completar_guardia(jsonb) to anon, authenticated;
drop trigger if exists zz_avisos on public.turnos;
create trigger zz_avisos after update on public.turnos for each row execute function privado.avisos_turno();

-- 5) Recordatorios: corre cada 10 minutos
create or replace function privado.recordar() returns void language plpgsql security definer set search_path = '' as $$
declare c record; ahora timestamp := now() at time zone 'America/Argentina/Buenos_Aires';
begin
  for c in select * from public.compras where estado = 'No se consigue' and recordar_el <= now() for update skip locked loop
    perform privado.avisar_a(c.user_id, 'compras', 'compra', 'Volvé a buscar este repuesto', c.descripcion || ' · intento ' || c.intentos + 1, 'compras', 'compra-' || c.id || '-reintento-' || c.intentos);
    update public.compras set estado = 'Pendiente', recordar_el = null where id = c.id;
  end loop;
  if extract(hour from ahora) between 9 and 19 then
    for c in select * from public.compras where estado = 'Pedido' and llega_el <= ahora::date loop
      perform privado.avisar_a(c.user_id, 'compras', 'compra', case when c.llega_el = ahora::date then 'Hoy llega un repuesto' else 'Repuesto atrasado: reclamalo' end, c.descripcion || coalesce(' · ' || c.proveedor, ''), 'compras', 'compra-' || c.id || '-llega-' || ahora::date);
    end loop;
  end if;
  -- Guardia: el informe se entrega dentro de las 24 horas
  for c in select r.id, r.user_id, r.operario_id, r.nro_orden, r.modelo from public.turnos t join public.reparaciones r on r.id = t.reparacion_id
    where t.guardia and r.estado in ('Ingresado','Diagnosticando','En reparación') and coalesce(r.info_cliente,'') = '' and r.created_at between now() - interval '24 hours' and now() - interval '18 hours' loop
    perform privado.avisar(c.user_id, privado.persona_de(c.user_id, c.operario_id), 'urgente', 'Guardia: falta el informe', c.nro_orden || ' · ' || coalesce(c.modelo,'') || ': quedan menos de 6 horas', 'tareas', 'informe-' || c.id);
    perform privado.avisar_a(c.user_id, 'turnos', 'urgente', 'Guardia: falta el informe', c.nro_orden || ' · ' || coalesce(c.modelo,'') || ': quedan menos de 6 horas', 'guardia', 'informe-' || c.id);
  end loop;
  delete from public.avisos where created_at < now() - interval '30 days';
end $$;

-- Despierta a la función "avisar". No lleva datos: ella lee los avisos pendientes de la base
create or replace function privado.mandar_avisos() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_url text := (select valor from privado.ajustes where clave = 'url_avisar');
begin
  if v_url is not null and exists (select 1 from pg_extension where extname = 'pg_net') then
    execute 'select net.http_post(url := $1, body := ''{}''::jsonb, headers := ''{"Content-Type":"application/json"}''::jsonb)' using v_url;
  end if;
  return null;
exception when others then return null;
end $$;
drop trigger if exists mandar_avisos on public.avisos;
create trigger mandar_avisos after insert on public.avisos for each statement execute function privado.mandar_avisos();
revoke execute on function privado.avisar(uuid,uuid,text,text,text,text,text), privado.avisar_a(uuid,text,text,text,text,text,text), privado.persona_de(uuid,uuid), privado.de_guardia(uuid), privado.avisos_orden(), privado.avisos_turno(), privado.avisos_compra(), privado.compra_fechas(), privado.recordar(), privado.mandar_avisos() from public;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('recordar-taller', '*/10 * * * *', 'select privado.recordar()'); end if;
end $$;
notify pgrst, 'reload schema';
commit;
