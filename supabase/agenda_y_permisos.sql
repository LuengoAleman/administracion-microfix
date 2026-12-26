-- MICROFIX: turnos con seña, precios y condiciones por servicio, y permisos por área. Va DESPUÉS de recepcion_y_taller.sql.
begin;
-- 1) Quién puede qué
create or replace function privado.recepcion() returns boolean language sql stable security definer set search_path = '' as $$ select coalesce((privado.acceso()).rol in ('asistente','administrador','gerente'), false) $$;
create or replace function privado.maneja_stock() returns boolean language sql stable security definer set search_path = '' as $$ select coalesce((privado.acceso()).rol in ('stock','administrador','gerente'), false) $$;
create or replace function privado.mi_operario() returns uuid language sql stable security definer set search_path = '' as $$ select (privado.acceso()).operario_id $$;
alter policy "crear" on public.stock with check (user_id = (select privado.negocio()) and (select privado.maneja_stock()));
alter policy "editar" on public.stock using (user_id = (select privado.negocio()) and (select privado.maneja_stock())) with check (user_id = (select privado.negocio()) and (select privado.maneja_stock()));
alter policy "borrar" on public.stock using (user_id = (select privado.negocio()) and (select privado.maneja_stock()));
alter policy "crear" on public.clientes with check (user_id = (select privado.negocio()) and (select privado.recepcion()));
alter policy "editar" on public.clientes using (user_id = (select privado.negocio()) and (select privado.recepcion())) with check (user_id = (select privado.negocio()));
alter policy "crear" on public.reparaciones with check (user_id = (select privado.negocio()) and (select privado.recepcion()));
-- El técnico solo cambia las órdenes que tiene asignadas
alter policy "editar" on public.reparaciones using (user_id = (select privado.negocio()) and ((select privado.recepcion()) or operario_id = (select privado.mi_operario()))) with check (user_id = (select privado.negocio()));

-- 2) Recepción entrega el repuesto: ahí se descuenta del stock
create or replace function public.entregar_repuesto(p_reparacion uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones;
begin
  if not (privado.recepcion() or privado.maneja_stock()) then raise exception 'Tu usuario no puede entregar repuestos'; end if;
  select * into r from public.reparaciones where id = p_reparacion and user_id = privado.negocio() for update;
  if not found or r.stock_id is null then raise exception 'Esta orden no tiene un repuesto reservado'; end if;
  if r.stock_descontado then raise exception 'Este repuesto ya se entregó'; end if;
  update public.stock set cantidad = cantidad - 1 where id = r.stock_id and user_id = r.user_id and cantidad > 0;
  if not found then raise exception 'No quedan unidades en el stock'; end if;
  update public.reparaciones set stock_descontado = true where id = r.id;
end $$;

-- 3) Servicios: duración, precio, seña y condiciones. Solo los cambia el gerente
create table if not exists public.servicios (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
  nombre text not null, tipo text not null, orden int not null default 0,
  minutos_presion int not null default 30 check (minutos_presion between 15 and 480),
  minutos_pegado int not null default 60 check (minutos_pegado between 15 and 480),
  minutos_iphone int not null default 60 check (minutos_iphone between 15 and 480),
  precio_inicial numeric, sena numeric not null default 0 check (sena >= 0),
  condiciones text, reservable boolean not null default false, activo boolean not null default true
);
create table if not exists public.agenda (
  user_id uuid primary key references auth.users(id), puestos int not null default 1 check (puestos between 1 and 20),
  horario jsonb not null default '{"1":[["10:00","18:00"]],"2":[["10:00","18:00"]],"3":[["10:00","18:00"]],"4":[["10:00","18:00"]],"5":[["10:00","18:00"]]}',
  anticipacion_horas int not null default 3 check (anticipacion_horas between 0 and 240), dias int not null default 14 check (dias between 1 and 60),
  dias_cerrados date[] not null default '{}', solo_registrados boolean not null default true,
  minutos_espera int not null default 60 check (minutos_espera between 10 and 1440), alias_pago text, titular text, modelos_presion text
);
create table if not exists public.turnos (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
  codigo text not null unique default replace(gen_random_uuid()::text,'-',''),
  cliente_id uuid references public.clientes(id) on delete set null, cliente_nombre text, cliente_dni text, cliente_tel text,
  servicio_id uuid references public.servicios(id) on delete set null, servicio text not null, tipo text not null, marca text, modelo text not null, detalle text,
  inicio timestamptz not null, minutos int not null, sena numeric not null default 0, precio_inicial numeric, condiciones text, acepto_el timestamptz not null default now(),
  estado text not null default 'Reservado' check (estado in ('Reservado','A confirmar','Confirmado','Rechazado','Cancelado','Cumplido','No vino')),
  comprobante text, motivo text, operario_id uuid references public.operarios(id) on delete set null, reparacion_id uuid references public.reparaciones(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists turnos_inicio on public.turnos(user_id, inicio);
alter table public.servicios enable row level security; alter table public.agenda enable row level security; alter table public.turnos enable row level security;
revoke all on public.servicios, public.agenda, public.turnos from anon, authenticated;
grant select, insert, update, delete on public.servicios to authenticated;
grant select, insert, update on public.agenda to authenticated;
grant select on public.turnos to authenticated;
grant update (estado, motivo, operario_id, reparacion_id, inicio) on public.turnos to authenticated;
create policy "ver" on public.servicios for select to authenticated using (user_id = (select privado.negocio()));
create policy "crear" on public.servicios for insert to authenticated with check (user_id = (select privado.negocio()) and (select privado.es_gerente()));
create policy "editar" on public.servicios for update to authenticated using (user_id = (select privado.negocio()) and (select privado.es_gerente())) with check (user_id = (select privado.negocio()));
create policy "borrar" on public.servicios for delete to authenticated using (user_id = (select privado.negocio()) and (select privado.es_gerente()));
create policy "ver" on public.agenda for select to authenticated using (user_id = (select privado.negocio()));
create policy "crear" on public.agenda for insert to authenticated with check (user_id = (select privado.negocio()) and (select privado.es_gerente()));
create policy "editar" on public.agenda for update to authenticated using (user_id = (select privado.negocio()) and (select privado.es_gerente())) with check (user_id = (select privado.negocio()));
create policy "ver" on public.turnos for select to authenticated using (user_id = (select privado.negocio()) and ((select privado.recepcion()) or operario_id = (select privado.mi_operario())));
create policy "editar" on public.turnos for update to authenticated using (user_id = (select privado.negocio()) and (select privado.recepcion())) with check (user_id = (select privado.negocio()));

-- 4) Cálculo de horarios
create or replace function privado.negocio_publico() returns uuid language sql stable security definer set search_path = '' as $$ select dueno_id from public.equipo where user_id = dueno_id order by created_at limit 1 $$;
create or replace function privado.norm_modelo(t text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(regexp_replace(lower(coalesce(t,'')), '\y(galaxy|samsung|motorola|xiaomi|4g|5g)\y', '', 'g'), '[^a-z0-9]', '', 'g') $$;
create or replace function privado.minutos_de(s public.servicios, p_marca text, p_modelo text) returns int
language sql stable security definer set search_path = '' as $$
  select case when p_marca ilike 'apple' or p_modelo ilike '%iphone%' then s.minutos_iphone
    when exists (select 1 from public.agenda a, regexp_split_to_table(coalesce(a.modelos_presion,''), '[,;\n]') m
      where a.user_id = s.user_id and privado.norm_modelo(m) <> '' and privado.norm_modelo(m) = privado.norm_modelo(p_modelo)) then s.minutos_presion
    else s.minutos_pegado end $$;
create or replace function privado.ocupados(p_negocio uuid, p_inicio timestamptz, p_minutos int, p_excepto uuid default null) returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from public.turnos t join public.agenda a on a.user_id = t.user_id
  where t.user_id = p_negocio and t.id is distinct from p_excepto
    and (t.estado in ('A confirmar','Confirmado') or (t.estado = 'Reservado' and t.created_at > now() - make_interval(mins => a.minutos_espera)))
    and t.inicio < p_inicio + make_interval(mins => p_minutos) and t.inicio + make_interval(mins => t.minutos) > p_inicio $$;
create or replace function public.turnos_libres(p_servicio uuid, p_marca text, p_modelo text) returns table (inicio timestamptz, minutos int)
language sql stable security definer set search_path = '' as $$
  with b as (select a.*, privado.minutos_de(s, p_marca, p_modelo) m from public.servicios s join public.agenda a on a.user_id = s.user_id
      where s.id = p_servicio and s.reservable and s.activo and s.user_id = privado.negocio_publico()),
  d as (select b.*, ((now() at time zone 'America/Argentina/Buenos_Aires')::date + g) dia from b, generate_series(0, b.dias) g),
  f as (select d.*, (d.dia + (r->>0)::time) desde, (d.dia + (r->>1)::time) hasta from d, jsonb_array_elements(coalesce(d.horario->(extract(dow from d.dia)::int::text), '[]')) r where d.dia <> all(d.dias_cerrados)),
  h as (select f.*, (x at time zone 'America/Argentina/Buenos_Aires') ini from f, generate_series(f.desde, f.hasta - make_interval(mins => f.m), interval '30 minutes') x)
  select h.ini, h.m from h where h.ini >= now() + make_interval(hours => h.anticipacion_horas) and privado.ocupados(h.user_id, h.ini, h.m) < h.puestos order by 1 $$;

-- 5) Lo que ve y hace el cliente
create or replace function public.opciones_turno() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', coalesce(n.nombre,'Microfix'), 'direccion', n.direccion, 'telefono', n.telefono, 'solo_registrados', a.solo_registrados,
    'servicios', coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'nombre',s.nombre,'precio_inicial',s.precio_inicial,'sena',s.sena,'condiciones',s.condiciones) order by s.orden, s.nombre)
      from public.servicios s where s.user_id = a.user_id and s.reservable and s.activo), '[]'))
  from public.agenda a left join public.negocio n on n.user_id = a.user_id where a.user_id = privado.negocio_publico() $$;

-- Devuelve {codigo} o {error}. No usa errores de base, para que los intentos fallidos también cuenten en el límite.
create or replace function public.reservar_turno(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_neg uuid := privado.negocio_publico(); a public.agenda; s public.servicios; c public.clientes; v_cod text; v_min int;
  d text := regexp_replace(coalesce(p->>'dni',''), '\D', '', 'g'); t text := regexp_replace(coalesce(p->>'telefono',''), '\D', '', 'g');
  v_ini timestamptz; h json := nullif(current_setting('request.headers', true),'')::json;
  v_ip text := 'turno ' || coalesce(h->>'cf-connecting-ip', trim(split_part(h->>'x-forwarded-for', ',', -1)), '?');
begin
  delete from public.consultas_publicas where momento < now() - interval '1 day';
  if (select count(*) from public.consultas_publicas q where q.ip = v_ip and q.momento > now() - interval '30 minutes') >= 8 then
    return jsonb_build_object('error','Hubo muchos intentos. Probá de nuevo en media hora o escribinos.'); end if;
  insert into public.consultas_publicas(ip) values (v_ip);
  select * into a from public.agenda where user_id = v_neg;
  begin
    select * into s from public.servicios where id = (p->>'servicio')::uuid and user_id = v_neg and reservable and activo;
    v_ini := (p->>'inicio')::timestamptz;
  exception when others then return jsonb_build_object('error','Elegí el servicio y el horario de nuevo.'); end;
  if s.id is null or a.user_id is null then return jsonb_build_object('error','Ese servicio no toma turnos.'); end if;
  if (p->>'acepta') is distinct from 'true' then return jsonb_build_object('error','Tenés que aceptar las condiciones.'); end if;
  if coalesce(trim(p->>'modelo'),'') = '' then return jsonb_build_object('error','Falta el modelo.'); end if;
  if length(d) not between 7 and 8 or length(t) < 10 then return jsonb_build_object('error','Revisá el DNI y el teléfono con código de área.'); end if;
  select * into c from public.clientes where user_id = v_neg and regexp_replace(coalesce(dni,''),'\D','','g') = d order by created_at limit 1;
  if (c.id is not null and right(regexp_replace(coalesce(c.telefono,''),'\D','','g'),8) <> right(t,8)) or (c.id is null and a.solo_registrados) then
    return jsonb_build_object('error','No pudimos validar tus datos con los que tenemos registrados. Escribinos y te ayudamos.'); end if;
  if c.id is null and length(trim(coalesce(p->>'nombre',''))) < 3 then return jsonb_build_object('error','Falta tu nombre y apellido.'); end if;
  perform pg_advisory_xact_lock(hashtext('turnos'));
  if (select count(*) from public.turnos x where x.user_id = v_neg and x.cliente_dni = d and x.inicio > now() and (x.estado in ('A confirmar','Confirmado') or (x.estado = 'Reservado' and x.created_at > now() - make_interval(mins => a.minutos_espera)))) >= 2 then
    return jsonb_build_object('error','Ya tenés 2 turnos pedidos. Escribinos si necesitás otro.'); end if;
  select l.minutos into v_min from public.turnos_libres(s.id, p->>'marca', p->>'modelo') l where l.inicio = v_ini;
  if v_min is null then return jsonb_build_object('error','Ese horario se acaba de ocupar. Elegí otro.'); end if;
  perform set_config('microfix.quien', 'Cliente', true);
  insert into public.turnos(user_id, cliente_id, cliente_nombre, cliente_dni, cliente_tel, servicio_id, servicio, tipo, marca, modelo, detalle, inicio, minutos, sena, precio_inicial, condiciones, estado)
  values (v_neg, c.id, coalesce(c.nombre, left(trim(p->>'nombre'),80)), d, coalesce(c.telefono, t), s.id, s.nombre, s.tipo, left(p->>'marca',40), left(trim(p->>'modelo'),80), left(p->>'detalle',500), v_ini, v_min, s.sena, s.precio_inicial, s.condiciones,
    case when s.sena > 0 then 'Reservado' else 'A confirmar' end) returning codigo into v_cod;
  return jsonb_build_object('codigo', v_cod);
end $$;
create or replace function public.ver_turno(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('servicio',t.servicio,'equipo',trim(concat_ws(' ',t.marca,t.modelo)),'inicio',t.inicio,'minutos',t.minutos,'sena',t.sena,'precio_inicial',t.precio_inicial,'condiciones',t.condiciones,'motivo',t.motivo,
    'estado', case when t.estado = 'Reservado' and t.created_at < now() - make_interval(mins => a.minutos_espera) then 'Vencido' else t.estado end,
    'vence', t.created_at + make_interval(mins => a.minutos_espera), 'alias', case when t.estado = 'Reservado' then a.alias_pago end, 'titular', case when t.estado = 'Reservado' then a.titular end,
    'nombre', coalesce(n.nombre,'Microfix'), 'direccion', n.direccion, 'telefono', n.telefono)
  from public.turnos t join public.agenda a on a.user_id = t.user_id left join public.negocio n on n.user_id = t.user_id where length(p_codigo) = 32 and t.codigo = p_codigo $$;
create or replace function public.informar_sena(p_codigo text, p_ruta text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare t public.turnos; v_puestos int;
begin
  perform pg_advisory_xact_lock(hashtext('turnos'));
  select * into t from public.turnos where length(p_codigo) = 32 and codigo = p_codigo and estado = 'Reservado' and inicio > now() for update;
  if not found or p_ruta not like p_codigo || '/%' or not exists (select 1 from storage.objects where bucket_id = 'comprobantes' and name = p_ruta) then return false; end if;
  select puestos into v_puestos from public.agenda where user_id = t.user_id;
  if privado.ocupados(t.user_id, t.inicio, t.minutos, t.id) >= v_puestos then return false; end if;
  perform set_config('microfix.quien', 'Cliente', true);
  update public.turnos set estado = 'A confirmar', comprobante = p_ruta where id = t.id;
  return true;
end $$;
create or replace function public.cancelar_turno(p_codigo text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('microfix.quien', 'Cliente', true);
  update public.turnos set estado = 'Cancelado' where length(p_codigo) = 32 and codigo = p_codigo and estado in ('Reservado','A confirmar','Confirmado') and inicio > now();
  return found;
end $$;

-- 6) Comprobantes: el cliente solo puede subirlo a su propio turno; verlo, solo recepción
create or replace function privado.turno_acepta(p_codigo text) returns boolean language sql stable security definer set search_path = '' as $$
  select length(p_codigo) = 32 and exists (select 1 from public.turnos t where t.codigo = p_codigo and t.estado = 'Reservado')
    and (select count(*) from storage.objects o where o.bucket_id = 'comprobantes' and o.name like p_codigo || '/%') < 3 $$;
create or replace function privado.turno_visible(p_codigo text) returns boolean language sql stable security definer set search_path = '' as $$
  select privado.recepcion() and exists (select 1 from public.turnos t where t.codigo = p_codigo and t.user_id = privado.negocio()) $$;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('comprobantes','comprobantes',false,5242880,array['image/jpeg','application/pdf']) on conflict (id) do nothing;
create policy "comprobantes subir" on storage.objects for insert to anon, authenticated with check (bucket_id = 'comprobantes' and privado.turno_acepta((storage.foldername(name))[1]));
create policy "comprobantes ver" on storage.objects for select to authenticated using (bucket_id = 'comprobantes' and privado.turno_visible((storage.foldername(name))[1]));

-- 7) Permisos de funciones
revoke execute on all functions in schema privado from public, anon;
grant usage on schema privado to anon;
grant execute on function privado.turno_acepta(text) to anon, authenticated;
grant execute on function privado.recepcion(), privado.maneja_stock(), privado.mi_operario(), privado.turno_visible(text) to authenticated;
revoke execute on function public.entregar_repuesto(uuid) from public, anon;
grant execute on function public.entregar_repuesto(uuid) to authenticated;
revoke execute on function public.turnos_libres(uuid,text,text), public.opciones_turno(), public.reservar_turno(jsonb), public.ver_turno(text), public.informar_sena(text,text), public.cancelar_turno(text) from public;
grant execute on function public.turnos_libres(uuid,text,text), public.opciones_turno(), public.reservar_turno(jsonb), public.ver_turno(text), public.informar_sena(text,text), public.cancelar_turno(text) to anon, authenticated;
do $$ declare t text; begin foreach t in array array['turnos','servicios'] loop
  execute format('create trigger registrar after insert or update or delete on public.%I for each row execute function privado.registrar()', t); end loop; end $$;

-- 8) Valores iniciales, para que el gerente los ajuste
insert into public.agenda(user_id) select privado.negocio_publico() where privado.negocio_publico() is not null on conflict do nothing;
insert into public.servicios(user_id, orden, nombre, tipo, minutos_presion, minutos_pegado, minutos_iphone, reservable, condiciones)
select privado.negocio_publico(), v.* from (values
 (1,'Cambio de pantalla','Cambio de pantalla',30,60,60,true,E'• Si el equipo no enciende o no da imagen, no podemos probar el resto antes de cambiar el módulo.\n• Si después de cambiarlo aparece otra falla causada por el golpe (placa, cámara, señal), te avisamos y te pasamos un presupuesto aparte. No avanzamos sin tu OK.\n• La garantía cubre el módulo que colocamos, no las fallas que el equipo ya tenía por el golpe.'),
 (2,'Cambio de batería','Batería',30,60,60,true,E'• En algunos iPhone hay que programar la batería o trasplantar una pieza (el flex), por eso lleva más tiempo.\n• Si el equipo no enciende por otra falla, te avisamos antes de seguir.\n• La garantía cubre la batería que colocamos.'),
 (3,'Cambio de pin de carga','Conector de carga',30,60,60,true,E'• Primero limpiamos y probamos el conector: a veces no hace falta cambiarlo.\n• Si el problema está en la placa, te pasamos un presupuesto aparte.\n• La garantía cubre el conector que colocamos.'),
 (4,'Cambio de cámara','Cámara',30,60,60,true,E'• Si la falla no es de la cámara sino de la placa, te avisamos antes de seguir.\n• La garantía cubre la cámara que colocamos.'),
 (5,'Limpieza química (equipo mojado)','Limpieza química',60,60,60,true,E'• No lo prendas ni lo cargues: traelo lo antes posible.\n• El valor inicial es fijo y cubre abrir, limpiar y revisar el equipo, aunque no se pueda recuperar.\n• Un equipo mojado puede fallar más adelante, aun después de la limpieza.\n• Si hace falta cambiar piezas, te pasamos un presupuesto aparte.')
) v(orden,nombre,tipo,a,b,c,r,cond) where privado.negocio_publico() is not null and not exists (select 1 from public.servicios);
commit;
notify pgrst, 'reload schema';
