do $$ begin
  if to_regclass('public.equipo') is not null then raise exception 'Esta base ya está actualizada. No se cambió nada.'; end if;
end $$;
create temp table antes on commit drop as select x.* from (values
  ('reparaciones', (select count(*) || ' ' || coalesce(md5(string_agg(concat_ws('|', coalesce(x.id::text, chr(0x2205)), coalesce(x.user_id::text, chr(0x2205)), coalesce(x.cliente_nombre::text, chr(0x2205)), coalesce(x.cliente_tel::text, chr(0x2205)), coalesce(x.cliente_email::text, chr(0x2205)), coalesce(x.cliente_id::text, chr(0x2205)), coalesce(x.marca::text, chr(0x2205)), coalesce(x.modelo::text, chr(0x2205)), coalesce(x.tipo::text, chr(0x2205)), coalesce(x.descripcion::text, chr(0x2205)), coalesce(x.estado::text, chr(0x2205)), coalesce(x.operario_id::text, chr(0x2205)), coalesce(x.costo_pieza::text, chr(0x2205)), coalesce(x.precio_mo::text, chr(0x2205)), coalesce(x.precio_total::text, chr(0x2205)), coalesce(x.fecha::text, chr(0x2205)), coalesce(x.created_at::text, chr(0x2205))), '~' order by x.id)), '') from public.reparaciones x)),
  ('clientes', (select count(*) || ' ' || coalesce(md5(string_agg(concat_ws('|', coalesce(x.id::text, chr(0x2205)), coalesce(x.user_id::text, chr(0x2205)), coalesce(x.nombre::text, chr(0x2205)), coalesce(x.telefono::text, chr(0x2205)), coalesce(x.email::text, chr(0x2205)), coalesce(x.notas::text, chr(0x2205)), coalesce(x.fecha::text, chr(0x2205)), coalesce(x.created_at::text, chr(0x2205))), '~' order by x.id)), '') from public.clientes x)),
  ('operarios', (select count(*) || ' ' || coalesce(md5(string_agg(concat_ws('|', coalesce(x.id::text, chr(0x2205)), coalesce(x.user_id::text, chr(0x2205)), coalesce(x.nombre::text, chr(0x2205)), coalesce(x.telefono::text, chr(0x2205)), coalesce(x.email::text, chr(0x2205)), coalesce(x.rol::text, chr(0x2205)), coalesce(x.created_at::text, chr(0x2205))), '~' order by x.id)), '') from public.operarios x)),
  ('stock', (select count(*) || ' ' || coalesce(md5(string_agg(concat_ws('|', coalesce(x.id::text, chr(0x2205)), coalesce(x.user_id::text, chr(0x2205)), coalesce(x.nombre::text, chr(0x2205)), coalesce(x.categoria::text, chr(0x2205)), coalesce(x.cantidad::text, chr(0x2205)), coalesce(x.minimo::text, chr(0x2205)), coalesce(x.costo_unitario::text, chr(0x2205)), coalesce(x.proveedor::text, chr(0x2205)), coalesce(x.created_at::text, chr(0x2205))), '~' order by x.id)), '') from public.stock x)),
  ('gastos', (select count(*) || ' ' || coalesce(md5(string_agg(concat_ws('|', coalesce(x.id::text, chr(0x2205)), coalesce(x.user_id::text, chr(0x2205)), coalesce(x.concepto::text, chr(0x2205)), coalesce(x.monto::text, chr(0x2205)), coalesce(x.fecha::text, chr(0x2205)), coalesce(x.categoria::text, chr(0x2205)), coalesce(x.created_at::text, chr(0x2205))), '~' order by x.id)), '') from public.gastos x))) x(tabla, huella);
create temp table numeros_antes on commit drop as select id, nro_orden, notas from public.reparaciones;

-- ===== actualizacion_tablero.sql =====
-- MICROFIX: actualización para tablero, compras y consulta del cliente.
-- Se corre UNA vez en Supabase > SQL Editor > New query > Run, ANTES de publicar la app nueva.
-- Solo agrega cosas: no borra datos. Si se corre dos veces no pasa nada.

-- 1) Columnas nuevas
alter table public.clientes     add column if not exists dni text;
alter table public.operarios    add column if not exists area text;
alter table public.stock        add column if not exists modelos text;
alter table public.reparaciones add column if not exists cliente_dni text;
alter table public.reparaciones add column if not exists area text;
alter table public.reparaciones add column if not exists area_desde timestamptz;
alter table public.reparaciones add column if not exists fecha_entrega date;
alter table public.reparaciones add column if not exists ultima_novedad timestamptz;
alter table public.reparaciones add column if not exists stock_id uuid;
alter table public.reparaciones add column if not exists stock_descontado boolean not null default false;
alter table public.reparaciones add column if not exists sin_repuesto boolean not null default false;

-- Las órdenes viejas cuentan la demora desde el día en que se cargaron
update public.reparaciones set area_desde = coalesce(created_at, now()) where area_desde is null;
alter table public.reparaciones alter column area_desde set default now();
-- Y se reparten por área según su tipo (mismo reparto que src/config/areas.js)
update public.reparaciones set area = case
    when estado = 'Listo' then 'retiro'
    when tipo ~* 'vidrio|glass' then 'remanufactura'
    when tipo ~* 'pantalla|m[oó]dulo|display|bater[ií]a|conector|pin de carga|c[aá]mara|micr[oó]fono|auricular|parlante|tapa|bot[oó]n' then 'piezas'
    when tipo ~* 'placa|microsold|microelec|ic de|mojad|encend|se[nñ]al|flash|sistema|software|datos|fpc|cuenta' then 'microelectronica'
    else 'recepcion' end
  where area is null;

-- 2) Compras
create table if not exists public.compras (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users,
  reparacion_id uuid references public.reparaciones(id) on delete set null,
  stock_id uuid references public.stock(id) on delete set null,
  descripcion text not null,
  categoria text,
  modelo text,
  cantidad int not null default 1 check (cantidad > 0),
  estado text not null default 'Pendiente' check (estado in ('Pendiente','Pedido','Recibido')),
  created_at timestamptz not null default now()
);
alter table public.compras enable row level security;
drop policy if exists "own" on public.compras;
create policy "own" on public.compras for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 3) Reglas automáticas de cada orden
create or replace function public.reparacion_reglas() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.area_desde := now();
  elsif new.area is distinct from old.area and old.area is not null then
    new.area_desde := now();
  end if;
  if new.estado = 'Entregado' then
    new.fecha_entrega := coalesce(new.fecha_entrega, (now() at time zone 'America/Argentina/Buenos_Aires')::date);
  else
    new.fecha_entrega := null;
  end if;
  -- El repuesto reservado se descuenta una sola vez, al quedar lista la reparación
  if new.estado in ('Listo','Entregado') and new.stock_id is not null and not new.stock_descontado then
    update public.stock set cantidad = greatest(coalesce(cantidad,0) - 1, 0) where id = new.stock_id;
    new.stock_descontado := true;
  end if;
  return new;
end $$;

-- Las órdenes que ya estaban entregadas no tienen fecha de entrega: se usa la de ingreso
update public.reparaciones set fecha_entrega = fecha where estado = 'Entregado' and fecha_entrega is null;

drop trigger if exists reparacion_reglas on public.reparaciones;
create trigger reparacion_reglas before insert or update on public.reparaciones
  for each row execute function public.reparacion_reglas();

-- 4) Recibir una compra: suma al stock y reserva el repuesto para su orden
create or replace function public.recibir_compra(p_id uuid, p_costo numeric default null) returns void
language plpgsql security invoker set search_path = '' as $$
declare c public.compras; s uuid;
begin
  select * into c from public.compras where id = p_id and estado <> 'Recibido' for update;
  if not found then raise exception 'La compra no existe o ya fue recibida'; end if;
  s := c.stock_id;
  if s is null then
    insert into public.stock(user_id, nombre, categoria, modelos, cantidad, minimo, costo_unitario)
    values (c.user_id, c.descripcion, c.categoria, c.modelo, c.cantidad, 0, coalesce(p_costo,0)) returning id into s;
  else
    update public.stock set cantidad = coalesce(cantidad,0) + c.cantidad, costo_unitario = coalesce(p_costo, costo_unitario) where id = s;
  end if;
  update public.compras set estado = 'Recibido', stock_id = s where id = c.id;
  update public.reparaciones set stock_id = s
    where id = c.reparacion_id and stock_id is null and not stock_descontado and not sin_repuesto;
end $$;
revoke execute on function public.recibir_compra(uuid, numeric) from public, anon;
grant execute on function public.recibir_compra(uuid, numeric) to authenticated;

-- 5) Consulta pública del cliente (por DNI o número de orden).
-- Devuelve lo mínimo: ni nombre, ni teléfono, ni precio, ni notas.
create table if not exists public.consultas_publicas (ip text, momento timestamptz not null default now());
create index if not exists consultas_publicas_momento on public.consultas_publicas(momento);
alter table public.consultas_publicas enable row level security; -- sin permisos: nadie la lee desde afuera

create or replace function public.consultar_estado(p_dato text)
returns table (nro_orden text, equipo text, estado text, ingreso date)
language plpgsql security definer set search_path = '' as $$
declare
  d text := left(regexp_replace(coalesce(p_dato,''), '\D', '', 'g'), 12);
  v_ip text := coalesce(split_part(nullif(current_setting('request.headers', true),'')::json->>'x-forwarded-for', ',', 1), '?');
begin
  delete from public.consultas_publicas where momento < now() - interval '1 day';
  if (select count(*) from public.consultas_publicas q where q.ip = v_ip and q.momento > now() - interval '10 minutes') >= 15 then
    raise exception 'Demasiadas consultas. Probá de nuevo en unos minutos.';
  end if;
  insert into public.consultas_publicas(ip) values (v_ip);
  if d = '' then return; end if;
  return query
    select r.nro_orden, trim(concat_ws(' ', r.marca, r.modelo)), r.estado, r.fecha
    from public.reparaciones r left join public.clientes c on c.id = r.cliente_id
    where case when length(d) >= 7
      then d in (regexp_replace(coalesce(r.cliente_dni,''), '\D', '', 'g'), regexp_replace(coalesce(c.dni,''), '\D', '', 'g'))
      else ltrim(regexp_replace(coalesce(r.nro_orden,''), '\D', '', 'g'), '0') = ltrim(d, '0') and ltrim(d,'0') <> ''
    end
    order by r.created_at desc limit 5;
end $$;
revoke execute on function public.consultar_estado(text) from public;
grant execute on function public.consultar_estado(text) to anon, authenticated;


notify pgrst, 'reload schema';


-- ===== usuarios_y_seguridad.sql =====
-- MICROFIX: usuarios del equipo, permisos por rol y registro de movimientos.
-- Se corre UNA vez, DESPUÉS de actualizacion_tablero.sql, en Supabase > SQL Editor.
--
--   >>> ANTES DE CORRER: cambiá el correo de la línea marcada con <<< por el tuyo <<<
--   Tiene que ser un correo REAL que ya exista en Authentication > Users.

do $$
declare
  v_correo text := current_setting('migracion.correo');   -- <<< ACÁ
  v_dueno uuid; t text;
begin
  if to_regclass('public.compras') is null then
    raise exception 'Primero corré actualizacion_tablero.sql y después este archivo.';
  end if;
  select id into v_dueno from auth.users where lower(email) = lower(trim(v_correo));
  if v_dueno is null then
    raise exception 'No hay ningún usuario con el correo %. Crealo en Authentication > Users y volvé a correr esto.', v_correo;
  end if;

  create table if not exists public.equipo (
    id uuid primary key default gen_random_uuid(),
    dueno_id uuid not null references auth.users(id),
    user_id uuid not null unique references auth.users(id) on delete cascade,
    nombre text, email text not null,
    rol text not null default 'tecnico' check (rol in ('tecnico','administrador','gerente')),
    operario_id uuid references public.operarios(id) on delete set null,
    activo boolean not null default true,
    created_at timestamptz not null default now()
  );
  if exists (select 1 from public.equipo where dueno_id <> v_dueno) then
    raise exception 'El equipo ya tiene otro gerente principal. No se cambió nada.';
  end if;
  insert into public.equipo(dueno_id, user_id, nombre, email, rol) values (v_dueno, v_dueno, 'Gerente', lower(trim(v_correo)), 'gerente')
    on conflict (user_id) do nothing;

  -- Todo lo cargado pasa a ser del negocio. En creado_por queda quién lo había cargado.
  foreach t in array array['reparaciones','clientes','operarios','stock','gastos','compras'] loop
    execute format('alter table public.%I add column if not exists creado_por uuid', t);
    execute format('update public.%I set creado_por = coalesce(creado_por, user_id)', t);
    execute format('alter table public.%I alter column creado_por set default auth.uid()', t);
  end loop;
end $$;

-- 1) ¿Quién es y qué puede hacer la persona conectada?
-- Si está dada de baja, o tiene verificación en dos pasos y no puso el código, no accede a nada.
create schema if not exists privado;
grant usage on schema privado to authenticated;
create or replace function privado.acceso() returns public.equipo
language sql stable security definer set search_path = '' as $$
  select e from public.equipo e
  where e.user_id = auth.uid() and e.activo
    and ((nullif(current_setting('request.jwt.claims', true),'')::json->>'aal') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = e.user_id and f.status = 'verified'))
$$;
create or replace function privado.negocio() returns uuid language sql stable security definer set search_path = '' as $$ select (privado.acceso()).dueno_id $$;
create or replace function privado.es_admin() returns boolean language sql stable security definer set search_path = '' as $$ select coalesce((privado.acceso()).rol in ('administrador','gerente'), false) $$;
create or replace function privado.es_gerente() returns boolean language sql stable security definer set search_path = '' as $$ select coalesce((privado.acceso()).rol = 'gerente', false) $$;
revoke execute on all functions in schema privado from public;
grant execute on function privado.negocio(), privado.es_admin(), privado.es_gerente() to authenticated;

create or replace function public.mi_perfil()
returns table (dueno_id uuid, nombre text, email text, rol text, operario_id uuid)
language sql stable security definer set search_path = '' as $$
  select a.dueno_id, a.nombre, a.email, a.rol, a.operario_id from privado.acceso() a where a.id is not null
$$;
revoke execute on function public.mi_perfil() from public, anon;
grant execute on function public.mi_perfil() to authenticated;

-- 2) Permisos por rol. Los controla la base: esconder un botón en la app no alcanza.
do $$
declare t text;
begin
  foreach t in array array['reparaciones','clientes','operarios','stock','gastos','compras'] loop
    execute format('drop policy if exists "own" on public.%I', t);
    execute format('drop policy if exists "ver" on public.%I', t);
    execute format('drop policy if exists "crear" on public.%I', t);
    execute format('drop policy if exists "editar" on public.%I', t);
    execute format('drop policy if exists "borrar" on public.%I', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "ver" on public.%I for select to authenticated using (user_id = (select privado.negocio())%s)', t,
      case when t = 'gastos' then ' and (select privado.es_admin())' else '' end);
    execute format('create policy "crear" on public.%I for insert to authenticated with check (user_id = (select privado.negocio())%s)', t,
      case when t in ('operarios','stock','gastos') then ' and (select privado.es_admin())'
           when t = 'compras' then ' and (estado = ''Pendiente'' or (select privado.es_admin()))' else '' end);
    execute format('create policy "editar" on public.%I for update to authenticated using (user_id = (select privado.negocio())%s) with check (user_id = (select privado.negocio())%s)', t,
      case when t in ('operarios','stock','gastos') then ' and (select privado.es_admin())'
           when t = 'compras' then ' and (estado = ''Pendiente'' or (select privado.es_admin()))' else '' end,
      case when t in ('operarios','stock','gastos') then ' and (select privado.es_admin())'
           when t = 'compras' then ' and (estado = ''Pendiente'' or (select privado.es_admin()))' else '' end);
    execute format('create policy "borrar" on public.%I for delete to authenticated using (user_id = (select privado.negocio()) and %s)', t,
      case when t = 'compras' then '(estado = ''Pendiente'' or (select privado.es_admin()))' else '(select privado.es_admin())' end);
  end loop;
end $$;

alter table public.equipo enable row level security;
drop policy if exists "ver" on public.equipo;
drop policy if exists "editar" on public.equipo;
create policy "ver" on public.equipo for select to authenticated using (dueno_id = (select privado.negocio()));
create policy "editar" on public.equipo for update to authenticated
  using (dueno_id = (select privado.negocio()) and (select privado.es_gerente()))
  with check (dueno_id = (select privado.negocio()));
-- Las altas pasan solo por la función "invitar"
revoke all on public.equipo from anon, authenticated;
grant select on public.equipo to authenticated;
grant update (nombre, rol, operario_id, activo) on public.equipo to authenticated;

create or replace function privado.proteger_gerente() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.user_id = old.dueno_id and (new.rol <> 'gerente' or not new.activo) then
    raise exception 'El gerente principal no se puede dar de baja ni cambiar de rol.';
  end if;
  return new;
end $$;
drop trigger if exists proteger_gerente on public.equipo;
create trigger proteger_gerente before update on public.equipo for each row execute function privado.proteger_gerente();

-- 3) El descuento de stock lo hace la base, aunque el técnico no pueda tocar el stock a mano
create or replace function privado.descontar_stock(p_stock uuid, p_negocio uuid) returns void
language sql security definer set search_path = '' as $$
  update public.stock set cantidad = greatest(coalesce(cantidad,0) - 1, 0) where id = p_stock and user_id = p_negocio
$$;
revoke execute on function privado.descontar_stock(uuid, uuid) from public, authenticated;
create or replace function public.reparacion_reglas() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.area_desde := now();
  elsif new.area is distinct from old.area and old.area is not null then
    new.area_desde := now();
  end if;
  if new.estado = 'Entregado' then
    new.fecha_entrega := coalesce(new.fecha_entrega, (now() at time zone 'America/Argentina/Buenos_Aires')::date);
  else
    new.fecha_entrega := null;
  end if;
  if new.estado in ('Listo','Entregado') and new.stock_id is not null and not new.stock_descontado then
    perform privado.descontar_stock(new.stock_id, new.user_id);
    new.stock_descontado := true;
  end if;
  return new;
end $$;

-- 4) Registro de movimientos: quién hizo qué y cuándo. Desde la app nadie lo puede borrar ni editar.
create table if not exists public.movimientos (
  id bigint generated always as identity primary key,
  dueno_id uuid, momento timestamptz not null default now(),
  quien text, tabla text not null, accion text not null, registro_id uuid, detalle jsonb
);
create index if not exists movimientos_momento on public.movimientos(dueno_id, momento desc);
alter table public.movimientos enable row level security;
revoke all on public.movimientos from anon, authenticated;
grant select on public.movimientos to authenticated;
drop policy if exists "ver" on public.movimientos;
create policy "ver" on public.movimientos for select to authenticated using (dueno_id = (select privado.negocio()) and (select privado.es_admin()));

create or replace function privado.registrar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end; d jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end; x jsonb;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(k.key, jsonb_build_array(a->k.key, k.value)) into x from jsonb_each(d) k where a->k.key is distinct from k.value;
    if x is null then return null; end if;
  else x := coalesce(d, a); end if;
  insert into public.movimientos(dueno_id, quien, tabla, accion, registro_id, detalle) values (
    (coalesce(d,a)->>(case when tg_table_name = 'equipo' then 'dueno_id' else 'user_id' end))::uuid,
    coalesce((select coalesce(nullif(e.nombre,''), e.email) from public.equipo e where e.user_id = auth.uid()), 'Sistema'),
    tg_table_name, case tg_op when 'INSERT' then 'Alta' when 'UPDATE' then 'Cambio' else 'Baja' end,
    (coalesce(d,a)->>'id')::uuid, x);
  return null;
end $$;
do $$
declare t text;
begin
  foreach t in array array['reparaciones','clientes','operarios','stock','gastos','compras','equipo'] loop
    execute format('drop trigger if exists registrar on public.%I', t);
    execute format('create trigger registrar after insert or update or delete on public.%I for each row execute function privado.registrar()', t);
  end loop;
end $$;

-- 5) Consulta del cliente: el límite usa la dirección que informa la red y no la que declara quien consulta
create or replace function public.consultar_estado(p_dato text)
returns table (nro_orden text, equipo text, estado text, ingreso date)
language plpgsql security definer set search_path = '' as $$
declare
  d text := left(regexp_replace(coalesce(p_dato,''), '\D', '', 'g'), 12);
  h json := nullif(current_setting('request.headers', true),'')::json;
  v_ip text := coalesce(h->>'cf-connecting-ip', trim(split_part(h->>'x-forwarded-for', ',', -1)), '?');
begin
  delete from public.consultas_publicas where momento < now() - interval '1 day';
  if (select count(*) from public.consultas_publicas q where q.ip = v_ip and q.momento > now() - interval '10 minutes') >= 15 then
    raise exception 'Demasiadas consultas. Probá de nuevo en unos minutos.';
  end if;
  insert into public.consultas_publicas(ip) values (v_ip);
  if d = '' then return; end if;
  return query
    select r.nro_orden, trim(concat_ws(' ', r.marca, r.modelo)), r.estado, r.fecha
    from public.reparaciones r left join public.clientes c on c.id = r.cliente_id
    where case when length(d) >= 7
      then d in (regexp_replace(coalesce(r.cliente_dni,''), '\D', '', 'g'), regexp_replace(coalesce(c.dni,''), '\D', '', 'g'))
      else ltrim(regexp_replace(coalesce(r.nro_orden,''), '\D', '', 'g'), '0') = ltrim(d, '0') and ltrim(d,'0') <> ''
    end
    order by r.created_at desc limit 5;
end $$;

-- 6) Quien no inició sesión no toca ninguna tabla
revoke all on all tables in schema public from anon;
revoke all on public.consultas_publicas from authenticated;
-- Permisos explícitos: los proyectos nuevos de Supabase pueden no darlos solos
grant select, insert, update, delete on public.reparaciones, public.clientes, public.operarios, public.stock, public.gastos, public.compras to authenticated;
grant select, insert, update, delete on public.equipo to service_role;


notify pgrst, 'reload schema';


-- ===== recepcion_y_taller.sql =====
-- MICROFIX: ingreso guiado, fotos, presupuestos y compras. Va DESPUÉS de usuarios_y_seguridad.sql.

-- 1) Orden: código secreto para el link del cliente, ingreso y presupuesto
alter table public.reparaciones add column if not exists codigo text not null default replace(gen_random_uuid()::text,'-','');
create unique index if not exists reparaciones_codigo on public.reparaciones(codigo);
alter table public.reparaciones add column if not exists imei text;
alter table public.reparaciones add column if not exists accesorios text;
alter table public.reparaciones add column if not exists condiciones text;
alter table public.reparaciones add column if not exists sena numeric not null default 0;
alter table public.reparaciones add column if not exists diagnostico text;
alter table public.reparaciones add column if not exists info_cliente text;
alter table public.reparaciones add column if not exists presupuesto_estado text check (presupuesto_estado in ('Enviado','Aceptado','Rechazado'));
alter table public.reparaciones add column if not exists presupuesto_fecha timestamptz;

-- 2) Rol asistente: ingresa equipos y maneja las compras, sin ver finanzas
alter table public.equipo drop constraint if exists equipo_rol_check;
alter table public.equipo add constraint equipo_rol_check check (rol in ('tecnico','asistente','stock','administrador','gerente'));
create or replace function privado.gestiona_compras() returns boolean language sql stable security definer set search_path = '' as $$ select coalesce((privado.acceso()).rol in ('asistente','stock','administrador','gerente'), false) $$;
revoke execute on function privado.gestiona_compras() from public;
grant execute on function privado.gestiona_compras() to authenticated;

-- 3) Compras: proveedor, fecha de llegada y repuesto que no se consigue
alter table public.compras add column if not exists proveedor text;
alter table public.compras add column if not exists llega_el date;
alter table public.compras drop constraint if exists compras_estado_check;
alter table public.compras add constraint compras_estado_check check (estado in ('Pendiente','Pedido','Recibido','No se consigue'));
drop policy if exists "crear" on public.compras;
drop policy if exists "editar" on public.compras;
drop policy if exists "borrar" on public.compras;
create policy "crear" on public.compras for insert to authenticated with check (user_id = (select privado.negocio()) and (estado = 'Pendiente' or (select privado.gestiona_compras())));
create policy "editar" on public.compras for update to authenticated using (user_id = (select privado.negocio()) and (estado = 'Pendiente' or (select privado.gestiona_compras()))) with check (user_id = (select privado.negocio()) and (estado = 'Pendiente' or (select privado.gestiona_compras())));
create policy "borrar" on public.compras for delete to authenticated using (user_id = (select privado.negocio()) and (estado = 'Pendiente' or (select privado.gestiona_compras())));
create or replace function public.recibir_compra(p_id uuid, p_costo numeric default null) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.compras; s uuid;
begin
  if not privado.gestiona_compras() then raise exception 'Tu usuario no puede recibir compras'; end if;
  select * into c from public.compras where id = p_id and user_id = privado.negocio() and estado <> 'Recibido' for update;
  if not found then raise exception 'La compra no existe o ya fue recibida'; end if;
  s := c.stock_id;
  if s is null then
    insert into public.stock(user_id, nombre, categoria, modelos, cantidad, minimo, costo_unitario, proveedor)
    values (c.user_id, c.descripcion, c.categoria, c.modelo, c.cantidad, 0, coalesce(p_costo,0), c.proveedor) returning id into s;
  else
    update public.stock set cantidad = coalesce(cantidad,0) + c.cantidad, costo_unitario = coalesce(p_costo, costo_unitario) where id = s;
  end if;
  update public.compras set estado = 'Recibido', stock_id = s where id = c.id;
  update public.reparaciones set stock_id = s, costo_pieza = case when coalesce(costo_pieza,0) = 0 then coalesce(p_costo,0) else costo_pieza end
    where id = c.reparacion_id and stock_id is null and not stock_descontado and not sin_repuesto;
end $$;
revoke execute on function public.recibir_compra(uuid, numeric) from public, anon;
grant execute on function public.recibir_compra(uuid, numeric) to authenticated;

-- 4) Datos del negocio para el comprobante
create table if not exists public.negocio (
  user_id uuid primary key references auth.users(id), nombre text not null default 'Microfix', direccion text, telefono text, horario text,
  condiciones text, ancho_termica int not null default 80 check (ancho_termica in (58,80))
);
alter table public.negocio enable row level security;
revoke all on public.negocio from anon;
grant select, insert, update on public.negocio to authenticated;
drop policy if exists "ver" on public.negocio; drop policy if exists "crear" on public.negocio; drop policy if exists "editar" on public.negocio;
create policy "ver" on public.negocio for select to authenticated using (user_id = (select privado.negocio()));
create policy "crear" on public.negocio for insert to authenticated with check (user_id = (select privado.negocio()) and (select privado.es_gerente()));
create policy "editar" on public.negocio for update to authenticated using (user_id = (select privado.negocio()) and (select privado.es_gerente())) with check (user_id = (select privado.negocio()));

-- 5) Fotos: privadas, solo las ve el equipo
create table if not exists public.fotos (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
  reparacion_id uuid not null references public.reparaciones(id) on delete cascade,
  momento text not null check (momento in ('ingreso','diagnostico','final')), ruta text not null unique,
  creado_por uuid default auth.uid(), created_at timestamptz not null default now()
);
create index if not exists fotos_reparacion on public.fotos(reparacion_id);
alter table public.fotos enable row level security;
revoke all on public.fotos from anon, authenticated;
grant select, insert, delete on public.fotos to authenticated;
drop policy if exists "ver" on public.fotos; drop policy if exists "crear" on public.fotos; drop policy if exists "borrar" on public.fotos;
create policy "ver" on public.fotos for select to authenticated using (user_id = (select privado.negocio()));
create policy "crear" on public.fotos for insert to authenticated with check (user_id = (select privado.negocio()));
create policy "borrar" on public.fotos for delete to authenticated using (user_id = (select privado.negocio()) and (select privado.es_admin()));
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('equipos','equipos',false,3145728,array['image/jpeg']) on conflict (id) do nothing;
drop policy if exists "equipos ver" on storage.objects; drop policy if exists "equipos subir" on storage.objects; drop policy if exists "equipos borrar" on storage.objects;
create policy "equipos ver" on storage.objects for select to authenticated using (bucket_id = 'equipos' and (storage.foldername(name))[1] = (select privado.negocio())::text);
create policy "equipos subir" on storage.objects for insert to authenticated with check (bucket_id = 'equipos' and (storage.foldername(name))[1] = (select privado.negocio())::text);
create policy "equipos borrar" on storage.objects for delete to authenticated using (bucket_id = 'equipos' and (storage.foldername(name))[1] = (select privado.negocio())::text and (select privado.es_admin()));

-- 6) Link del cliente: con el código secreto ve el detalle y responde el presupuesto
create or replace function public.ver_orden(p_codigo text)
returns table (nro_orden text, equipo text, falla text, estado text, ingreso date, informe text, presupuesto text, total numeric, sena numeric, condiciones text)
language sql stable security definer set search_path = '' as $$
  select r.nro_orden, trim(concat_ws(' ', r.marca, r.modelo)), r.tipo, r.estado, r.fecha, r.info_cliente, r.presupuesto_estado,
    case when r.presupuesto_estado is not null then r.precio_total end, r.sena, r.condiciones
  from public.reparaciones r where length(p_codigo) = 32 and r.codigo = p_codigo
$$;
create or replace function public.responder_presupuesto(p_codigo text, p_acepta boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('microfix.quien', 'Cliente', true);
  update public.reparaciones set
    presupuesto_estado = case when p_acepta then 'Aceptado' else 'Rechazado' end,
    estado = case when p_acepta then 'En reparación' else estado end,
    area = case when p_acepta then area else 'retiro' end,
    stock_id = case when p_acepta or stock_descontado then stock_id end
  where length(p_codigo) = 32 and codigo = p_codigo and presupuesto_estado = 'Enviado' and estado = 'Presupuestado';
  if not found then return false; end if;
  if not p_acepta then
    delete from public.compras c using public.reparaciones r where r.codigo = p_codigo and c.reparacion_id = r.id and c.estado = 'Pendiente';
  end if;
  return true;
end $$;
revoke execute on function public.ver_orden(text), public.responder_presupuesto(text, boolean) from public;
grant execute on function public.ver_orden(text), public.responder_presupuesto(text, boolean) to anon, authenticated;

create or replace function privado.registrar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) - 'codigo' end; d jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) - 'codigo' end; x jsonb;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(k.key, jsonb_build_array(a->k.key, k.value)) into x from jsonb_each(d) k where a->k.key is distinct from k.value;
    if x is null then return null; end if;
  else x := coalesce(d, a); end if;
  insert into public.movimientos(dueno_id, quien, tabla, accion, registro_id, detalle) values (
    (coalesce(d,a)->>(case when tg_table_name = 'equipo' then 'dueno_id' else 'user_id' end))::uuid,
    coalesce(nullif(current_setting('microfix.quien', true),''), (select coalesce(nullif(e.nombre,''), e.email) from public.equipo e where e.user_id = auth.uid()), 'Sistema'),
    tg_table_name, case tg_op when 'INSERT' then 'Alta' when 'UPDATE' then 'Cambio' else 'Baja' end,
    (coalesce(d,a)->>'id')::uuid, x);
  return null;
end $$;

-- 7) Tope diario del reconocimiento por foto, para que el gasto no se dispare
create table if not exists public.usos_ia (user_id uuid not null, momento timestamptz not null default now());
create index if not exists usos_ia_momento on public.usos_ia(user_id, momento);
alter table public.usos_ia enable row level security;
revoke all on public.usos_ia from anon, authenticated;
grant select, insert on public.usos_ia to service_role;

notify pgrst, 'reload schema';


-- ===== agenda_y_permisos.sql =====
-- MICROFIX: turnos con seña, precios y condiciones por servicio, y permisos por área. Va DESPUÉS de recepcion_y_taller.sql.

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

notify pgrst, 'reload schema';


-- ===== permisos.sql =====
-- MICROFIX: poderes por persona, que da o quita el gerente. Va DESPUÉS de agenda_y_permisos.sql.

-- permisos vacío (null) = los que trae el rol. Si el gerente los cambia, valen los de la lista.
alter table public.equipo add column if not exists permisos text[]
  check (permisos <@ array['recepcion','turnos','compras','stock','general','finanzas','administrar']);
grant update (permisos) on public.equipo to authenticated;

create or replace function privado.permisos_rol(p_rol text) returns text[] language sql immutable set search_path = '' as $$
  select case p_rol
    when 'gerente' then array['recepcion','turnos','compras','stock','general','finanzas','administrar']
    when 'administrador' then array['recepcion','turnos','compras','stock','general','finanzas','administrar']
    when 'asistente' then array['recepcion','turnos','compras']
    when 'stock' then array['compras','stock']
    else array[]::text[] end $$;
create or replace function privado.puede(p_permiso text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select a.rol = 'gerente' or p_permiso = any(coalesce(a.permisos, privado.permisos_rol(a.rol))) from privado.acceso() a where a.id is not null), false) $$;
create or replace function public.mis_permisos() returns text[] language sql stable security definer set search_path = '' as $$
  select case when a.rol = 'gerente' then privado.permisos_rol('gerente') else coalesce(a.permisos, privado.permisos_rol(a.rol)) end from privado.acceso() a where a.id is not null $$;

-- Las reglas que ya existían pasan a mirar los permisos en vez del rol
create or replace function privado.recepcion() returns boolean language sql stable security definer set search_path = '' as $$ select privado.puede('recepcion') $$;
create or replace function privado.maneja_stock() returns boolean language sql stable security definer set search_path = '' as $$ select privado.puede('stock') $$;
create or replace function privado.gestiona_compras() returns boolean language sql stable security definer set search_path = '' as $$ select privado.puede('compras') $$;
create or replace function privado.es_admin() returns boolean language sql stable security definer set search_path = '' as $$ select privado.puede('administrar') $$;
create or replace function privado.ve_finanzas() returns boolean language sql stable security definer set search_path = '' as $$ select privado.puede('finanzas') $$;
create or replace function privado.ve_turnos() returns boolean language sql stable security definer set search_path = '' as $$ select privado.puede('turnos') $$;
-- Ve todas las órdenes quien las necesita; los demás, solo las que tienen asignadas
create or replace function privado.ve_ordenes() returns boolean language sql stable security definer set search_path = '' as $$
  select privado.puede('recepcion') or privado.puede('compras') or privado.puede('stock') or privado.puede('general') or privado.puede('finanzas') $$;

alter policy "ver" on public.gastos using (user_id = (select privado.negocio()) and (select privado.ve_finanzas()));
alter policy "crear" on public.gastos with check (user_id = (select privado.negocio()) and (select privado.ve_finanzas()));
alter policy "editar" on public.gastos using (user_id = (select privado.negocio()) and (select privado.ve_finanzas())) with check (user_id = (select privado.negocio()) and (select privado.ve_finanzas()));
alter policy "borrar" on public.gastos using (user_id = (select privado.negocio()) and (select privado.ve_finanzas()));
alter policy "ver" on public.reparaciones using (user_id = (select privado.negocio()) and ((select privado.ve_ordenes()) or operario_id = (select privado.mi_operario())));
alter policy "ver" on public.clientes using (user_id = (select privado.negocio()) and ((select privado.recepcion()) or (select privado.ve_turnos()) or (select privado.puede('general'))));
alter policy "ver" on public.turnos using (user_id = (select privado.negocio()) and ((select privado.ve_turnos()) or operario_id = (select privado.mi_operario())));
alter policy "editar" on public.turnos using (user_id = (select privado.negocio()) and (select privado.ve_turnos())) with check (user_id = (select privado.negocio()));
-- Fotos: solo de las órdenes que la persona puede ver
alter policy "ver" on public.fotos using (user_id = (select privado.negocio()) and exists (select 1 from public.reparaciones r where r.id = reparacion_id));
alter policy "crear" on public.fotos with check (user_id = (select privado.negocio()) and exists (select 1 from public.reparaciones r where r.id = reparacion_id));
alter policy "equipos ver" on storage.objects using (bucket_id = 'equipos' and (storage.foldername(name))[1] = (select privado.negocio())::text and exists (select 1 from public.reparaciones r where r.id::text = (storage.foldername(name))[2]));
create or replace function privado.turno_visible(p_codigo text) returns boolean language sql stable security definer set search_path = '' as $$
  select privado.ve_turnos() and exists (select 1 from public.turnos t where t.codigo = p_codigo and t.user_id = privado.negocio()) $$;

-- Cuántas unidades están reservadas en total, sin mostrar de quién son
create or replace function public.reservas_stock() returns table (stock_id uuid, cantidad bigint) language sql stable security definer set search_path = '' as $$
  select r.stock_id, count(*) from public.reparaciones r where r.user_id = privado.negocio() and r.stock_id is not null and not r.stock_descontado and r.estado not in ('Entregado','Sin solución') group by 1 $$;
create or replace function public.entregar_repuesto(p_reparacion uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones;
begin
  if not privado.gestiona_compras() then raise exception 'Tu usuario no puede entregar repuestos'; end if;
  select * into r from public.reparaciones where id = p_reparacion and user_id = privado.negocio() for update;
  if not found or r.stock_id is null then raise exception 'Esta orden no tiene un repuesto reservado'; end if;
  if r.stock_descontado then raise exception 'Este repuesto ya se entregó'; end if;
  update public.stock set cantidad = cantidad - 1 where id = r.stock_id and user_id = r.user_id and cantidad > 0;
  if not found then raise exception 'No quedan unidades en el stock'; end if;
  update public.reparaciones set stock_descontado = true where id = r.id;
end $$;

revoke execute on function privado.permisos_rol(text), privado.puede(text), privado.ve_finanzas(), privado.ve_turnos(), privado.ve_ordenes() from public, anon;
grant execute on function privado.puede(text), privado.ve_finanzas(), privado.ve_turnos(), privado.ve_ordenes() to authenticated;
revoke execute on function public.mis_permisos(), public.reservas_stock() from public, anon;
grant execute on function public.mis_permisos(), public.reservas_stock() to authenticated;

notify pgrst, 'reload schema';


-- ===== repuestos_y_caja.sql =====
-- MICROFIX: seguimiento de cada repuesto entregado y caja diaria. Va DESPUÉS de permisos.sql.

-- 0) Permiso nuevo: caja
alter table public.equipo drop constraint if exists equipo_permisos_check;
alter table public.equipo add constraint equipo_permisos_check check (permisos <@ array['recepcion','turnos','compras','stock','caja','general','finanzas','administrar']);
create or replace function privado.permisos_rol(p_rol text) returns text[] language sql immutable set search_path = '' as $$
  select case when p_rol in ('gerente','administrador') then array['recepcion','turnos','compras','stock','caja','general','finanzas','administrar']
    when p_rol = 'asistente' then array['recepcion','turnos','compras','caja'] when p_rol = 'stock' then array['compras','stock'] else array[]::text[] end $$;

-- 1) Cada repuesto que sale del stock queda a nombre de alguien hasta que se cierra
create table if not exists public.entregas (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
  reparacion_id uuid references public.reparaciones(id) on delete set null, stock_id uuid references public.stock(id) on delete set null,
  repuesto text not null, costo numeric not null default 0, operario_id uuid references public.operarios(id) on delete set null,
  estado text not null default 'Entregado' check (estado in ('Entregado','Usado','A devolver','Devuelto','Dañado')),
  origen text not null default 'Stock' check (origen in ('Stock','Scrap')), donante text,
  motivo text, nota text, entregado_por uuid default auth.uid(), created_at timestamptz not null default now(), cerrado_el timestamptz
);
create index if not exists entregas_abiertas on public.entregas(user_id, estado);
create index if not exists entregas_reparacion on public.entregas(reparacion_id);
alter table public.entregas enable row level security;
revoke all on public.entregas from anon, authenticated;
grant select on public.entregas to authenticated;
create policy "ver" on public.entregas for select to authenticated using (user_id = (select privado.negocio()) and ((select privado.gestiona_compras()) or (select privado.ve_finanzas()) or operario_id = (select privado.mi_operario())));

-- Entregar cualquier repuesto a un técnico, con o sin orden
create or replace function public.entregar_stock(p_stock uuid, p_operario uuid, p_reparacion uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.stock; v_neg uuid := privado.negocio();
begin
  if not privado.gestiona_compras() then raise exception 'Tu usuario no puede entregar repuestos'; end if;
  if not exists (select 1 from public.operarios where id = p_operario and user_id = v_neg) then raise exception 'Elegí a quién se lo das'; end if;
  if p_reparacion is not null and not exists (select 1 from public.reparaciones where id = p_reparacion and user_id = v_neg and estado in ('Ingresado','Diagnosticando','Presupuestado','En reparación')) then raise exception 'Esa orden no está activa'; end if;
  update public.stock set cantidad = cantidad - 1 where id = p_stock and user_id = v_neg and cantidad > 0 returning * into s;
  if not found then raise exception 'No quedan unidades en el stock'; end if;
  insert into public.entregas(user_id, reparacion_id, stock_id, repuesto, costo, operario_id) values (v_neg, p_reparacion, s.id, s.nombre, coalesce(s.costo_unitario,0), p_operario);
end $$;
-- Entregar el repuesto reservado para una orden
create or replace function public.entregar_repuesto(p_reparacion uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones;
begin
  if not privado.gestiona_compras() then raise exception 'Tu usuario no puede entregar repuestos'; end if;
  select * into r from public.reparaciones where id = p_reparacion and user_id = privado.negocio() for update;
  if not found or r.stock_id is null then raise exception 'Esta orden no tiene un repuesto reservado'; end if;
  if r.stock_descontado then raise exception 'Este repuesto ya se entregó'; end if;
  if r.operario_id is null then raise exception 'Asigná primero un técnico a la orden'; end if;
  perform public.entregar_stock(r.stock_id, r.operario_id, r.id);
  update public.reparaciones set stock_descontado = true where id = r.id;
end $$;
-- El técnico dice si lo usó o si lo devuelve
create or replace function public.cerrar_repuesto(p_entrega uuid, p_usado boolean, p_motivo text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.entregas;
begin
  select * into e from public.entregas where id = p_entrega and user_id = privado.negocio() and estado = 'Entregado' for update;
  if not found then raise exception 'Este repuesto ya está cerrado'; end if;
  if not (privado.gestiona_compras() or coalesce(e.operario_id = privado.mi_operario(), false)) then raise exception 'Este repuesto lo tiene otro técnico'; end if;
  if p_usado then update public.entregas set estado = 'Usado', cerrado_el = now() where id = e.id; return; end if;
  if length(trim(coalesce(p_motivo,''))) < 3 then raise exception 'Contá por qué no lo usaste'; end if;
  update public.entregas set estado = 'A devolver', motivo = left(trim(p_motivo),300) where id = e.id;
  -- La orden queda sin repuesto y sin ese costo; si hace falta otro, el técnico lo pide de nuevo
  update public.reparaciones set stock_id = null, stock_descontado = false, sin_repuesto = true, costo_pieza = 0
    where id = e.reparacion_id and stock_id = e.stock_id and stock_descontado;
end $$;
-- Recepción lo recibe: sano vuelve al stock; dañado queda como pérdida
create or replace function public.recibir_devolucion(p_entrega uuid, p_sano boolean, p_nota text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.entregas;
begin
  if not privado.gestiona_compras() then raise exception 'Tu usuario no puede recibir devoluciones'; end if;
  select * into e from public.entregas where id = p_entrega and user_id = privado.negocio() and estado = 'A devolver' for update;
  if not found then raise exception 'Esta devolución ya se cerró'; end if;
  if not p_sano and length(trim(coalesce(p_nota,''))) < 3 then raise exception 'Contá qué daño tiene'; end if;
  if p_sano then
    update public.stock set cantidad = coalesce(cantidad,0) + 1 where id = e.stock_id and user_id = e.user_id;
    if not found then raise exception 'Ese repuesto ya no existe en el stock. Cargalo de nuevo.'; end if;
  elsif e.costo > 0 then
    insert into public.gastos(user_id, concepto, monto, fecha, categoria) values (e.user_id, 'Repuesto dañado: ' || e.repuesto, e.costo, (now() at time zone 'America/Argentina/Buenos_Aires')::date, 'Repuesto dañado');
  end if;
  update public.entregas set estado = case when p_sano then 'Devuelto' else 'Dañado' end, nota = left(trim(p_nota),300), cerrado_el = now() where id = e.id;
end $$;

-- Pieza sacada de un equipo de scrap: no toca el stock ni tiene costo, y queda escrito de qué modelo salió
create or replace function public.usar_scrap(p_reparacion uuid, p_pieza text, p_donante text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones;
begin
  select * into r from public.reparaciones where id = p_reparacion and user_id = privado.negocio() for update;
  if not found or not (coalesce(r.operario_id = privado.mi_operario(), false) or privado.gestiona_compras()) then raise exception 'Esta orden no es tuya'; end if;
  if r.estado not in ('Diagnosticando','Presupuestado','En reparación') then raise exception 'El scrap se carga mientras se diagnostica o repara'; end if;
  if length(trim(coalesce(p_pieza,''))) < 2 or length(trim(coalesce(p_donante,''))) < 2 then raise exception 'Completá la pieza y el modelo del que salió'; end if;
  insert into public.entregas(user_id, reparacion_id, repuesto, operario_id, estado, origen, donante, cerrado_el) values (r.user_id, r.id, left(trim(p_pieza),120), r.operario_id, 'Usado', 'Scrap', left(trim(p_donante),120), now());
  if not r.stock_descontado then
    update public.reparaciones set stock_id = null, sin_repuesto = true, costo_pieza = 0 where id = r.id;
    delete from public.compras where reparacion_id = r.id and estado = 'Pendiente';
  end if;
end $$;

-- Quién cambia cada estado:
--   Recepción: Ingresado (Recibido), Listo para retirar, Cliente notificado, Entregado (Retirado)
--   Técnico asignado: Diagnosticando, Presupuestado, En reparación, Listo (Reparado), Sin solución (Irreparable)
alter table public.reparaciones add column if not exists irreparable boolean not null default false;
alter table public.reparaciones add column if not exists presupuesto_monto numeric;
alter table public.reparaciones add column if not exists sin_reparacion boolean not null default false;
alter table public.reparaciones add column if not exists motivo_cancelacion text;
create or replace function public.reparacion_reglas() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_libre boolean := auth.uid() is null or coalesce(current_setting('microfix.quien', true),'') = 'Cliente' or privado.es_admin();
  v_recepcion boolean := privado.recepcion();
  v_final text[] := array['Listo para retirar','Cliente notificado','Entregado'];
begin
  if tg_op = 'INSERT' then
    new.area_desde := now();
  else
    if new.area is distinct from old.area and old.area is not null then new.area_desde := now(); end if;
    if not v_libre then
      if not v_recepcion then
        -- Los datos del ingreso los carga recepción: el técnico no los cambia
        new.nro_orden := old.nro_orden; new.cliente_id := old.cliente_id; new.cliente_nombre := old.cliente_nombre; new.cliente_dni := old.cliente_dni; new.cliente_tel := old.cliente_tel; new.cliente_email := old.cliente_email;
        new.marca := old.marca; new.modelo := old.modelo; new.imei := old.imei; new.accesorios := old.accesorios; new.sena := old.sena; new.fecha := old.fecha; new.codigo := old.codigo; new.condiciones := old.condiciones;
        if new.estado = old.estado and old.estado = any(v_final || 'Ingresado'::text) and (new.tipo, new.descripcion, new.notas, new.diagnostico, new.info_cliente, new.precio_mo, new.precio_total) is distinct from (old.tipo, old.descripcion, old.notas, old.diagnostico, old.info_cliente, old.precio_mo, old.precio_total) then
          raise exception 'En este paso la orden la maneja recepción';
        end if;
      end if;
      if new.estado is distinct from old.estado then
        if new.estado = 'Ingresado' then raise exception 'La orden ya está en el taller: solo un administrador la vuelve a Recibido';
        elsif new.estado = any(v_final) then
          if not v_recepcion then raise exception 'Ese paso lo hace recepción'; end if;
          if not (new.sin_reparacion or old.estado = any(v_final || array['Ingresado','Listo','Sin solución']) or coalesce(old.presupuesto_estado,'') = 'Rechazado') then raise exception 'El técnico todavía no terminó esta orden'; end if;
        elsif old.estado = any(v_final) then raise exception 'Esta orden ya está en manos de recepción';
        elsif not coalesce(old.operario_id = privado.mi_operario(), false) and not (v_recepcion and old.estado = 'Presupuestado' and new.estado = 'En reparación') then
          raise exception 'Ese paso lo hace el técnico asignado';
        end if;
      end if;
    end if;
    if new.estado is distinct from old.estado and new.estado = any(v_final || array['Listo','Sin solución'])
      and exists (select 1 from public.entregas e where e.reparacion_id = new.id and e.estado = 'Entregado') then
      raise exception 'Falta confirmar si se usó o se devuelve el repuesto de %', new.nro_orden;
    end if;
    -- El cliente se lo lleva sin reparar: queda el motivo, no se cobra y se libera el repuesto
    if new.estado = 'Entregado' and new.sin_reparacion and old.estado is distinct from 'Entregado' then
      if length(trim(coalesce(new.motivo_cancelacion,''))) < 3 then raise exception 'Anotá por qué se lo lleva sin reparar'; end if;
      new.precio_total := 0; new.precio_mo := 0; new.costo_pieza := 0;
      if not new.stock_descontado then new.stock_id := null; end if;
      delete from public.compras where reparacion_id = new.id and estado = 'Pendiente';
    end if;
    -- Presupuesto rechazado: se guarda cuánto era y deja de contar como plata a cobrar
    if new.presupuesto_estado = 'Rechazado' and old.presupuesto_estado is distinct from 'Rechazado' then
      new.presupuesto_monto := old.precio_total; new.precio_total := 0; new.precio_mo := 0; new.costo_pieza := 0;
    end if;
  end if;
  if new.estado = 'Sin solución' then
    new.irreparable := true;
    if not new.stock_descontado then new.stock_id := null; end if;
  elsif new.estado in ('Diagnosticando','Presupuestado','En reparación','Listo') then new.irreparable := false; end if;
  if new.estado <> 'Entregado' then new.sin_reparacion := false; end if;
  if new.estado = 'Entregado' then
    new.fecha_entrega := coalesce(new.fecha_entrega, (now() at time zone 'America/Argentina/Buenos_Aires')::date);
  else
    new.fecha_entrega := null;
  end if;
  if new.estado = any(v_final || 'Listo'::text) and not new.irreparable and not new.sin_reparacion and new.presupuesto_estado is distinct from 'Rechazado' and new.stock_id is not null and not new.stock_descontado then
    perform privado.descontar_stock(new.stock_id, new.user_id);
    insert into public.entregas(user_id, reparacion_id, stock_id, repuesto, costo, operario_id, estado, nota, cerrado_el)
      select new.user_id, case when tg_op = 'UPDATE' then new.id end, s.id, s.nombre, coalesce(s.costo_unitario,0), new.operario_id, 'Usado', 'Se descontó al terminar ' || coalesce(new.nro_orden,'') || ': nadie registró la entrega', now()
      from public.stock s where s.id = new.stock_id;
    new.stock_descontado := true;
  end if;
  return new;
end $$;
create or replace function public.reservas_stock() returns table (stock_id uuid, cantidad bigint) language sql stable security definer set search_path = '' as $$
  select r.stock_id, count(*) from public.reparaciones r where r.user_id = privado.negocio() and r.stock_id is not null and not r.stock_descontado and r.estado in ('Ingresado','Diagnosticando','Presupuestado','En reparación') group by 1 $$;
-- El cliente ve si se usa una pieza recuperada antes de aceptar el presupuesto
create or replace function public.ver_orden(p_codigo text)
returns table (nro_orden text, equipo text, falla text, estado text, ingreso date, informe text, presupuesto text, total numeric, sena numeric, condiciones text)
language sql stable security definer set search_path = '' as $$
  select r.nro_orden, trim(concat_ws(' ', r.marca, r.modelo)), r.tipo, r.estado, r.fecha,
    nullif(concat_ws(E'\n\n', nullif(r.info_cliente,''), (select '♻️ Se usa una pieza recuperada (scrap): ' || string_agg(e.repuesto, ', ') || '. No es nueva.' from public.entregas e where e.reparacion_id = r.id and e.origen = 'Scrap')), ''),
    r.presupuesto_estado, case when r.presupuesto_estado is not null then r.precio_total end, r.sena, r.condiciones
  from public.reparaciones r where length(p_codigo) = 32 and r.codigo = p_codigo $$;

-- 2) Caja: cada cobro queda a nombre de quien lo hizo, y no se borra: se anula con motivo
create table if not exists public.cierres (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), persona uuid not null, quien text not null,
  totales jsonb not null, fondo numeric not null default 0, esperado numeric not null, contado numeric not null, diferencia numeric not null, nota text, created_at timestamptz not null default now()
);
create table if not exists public.cobros (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
  reparacion_id uuid references public.reparaciones(id) on delete set null, turno_id uuid references public.turnos(id) on delete set null, gasto_id uuid references public.gastos(id) on delete set null,
  tipo text not null check (tipo in ('Ingreso','Egreso')), concepto text not null, monto numeric not null check (monto > 0),
  medio text not null check (medio in ('Efectivo','Transferencia','Mercado Pago','Débito','Crédito','Otro')),
  creado_por uuid not null default auth.uid(), quien text not null, cierre_id uuid references public.cierres(id), anulado text, created_at timestamptz not null default now()
);
create index if not exists cobros_abiertos on public.cobros(user_id, creado_por) where cierre_id is null;
create index if not exists cobros_reparacion on public.cobros(reparacion_id);
alter table public.cobros enable row level security; alter table public.cierres enable row level security;
revoke all on public.cobros, public.cierres from anon, authenticated;
grant select on public.cobros, public.cierres to authenticated;
create policy "ver" on public.cobros for select to authenticated using (user_id = (select privado.negocio()) and (creado_por = (select auth.uid()) or (select privado.ve_finanzas())));
create policy "ver" on public.cierres for select to authenticated using (user_id = (select privado.negocio()) and (persona = (select auth.uid()) or (select privado.ve_finanzas())));
create or replace function privado.mi_nombre() returns text language sql stable security definer set search_path = '' as $$ select coalesce((select coalesce(nullif(e.nombre,''), e.email) from public.equipo e where e.user_id = auth.uid()), 'Sistema') $$;

create or replace function public.registrar_caja(p_tipo text, p_monto numeric, p_medio text, p_concepto text, p_reparacion uuid default null, p_categoria text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_neg uuid := privado.negocio(); v_gasto uuid;
begin
  if not privado.puede('caja') then raise exception 'Tu usuario no maneja la caja'; end if;
  if p_monto is null or p_monto <= 0 then raise exception 'Revisá el monto'; end if;
  if p_reparacion is not null and not exists (select 1 from public.reparaciones where id = p_reparacion and user_id = v_neg) then raise exception 'No se encontró la orden'; end if;
  if p_tipo = 'Egreso' and p_categoria is not null then
    insert into public.gastos(user_id, concepto, monto, fecha, categoria) values (v_neg, left(p_concepto,200), p_monto, (now() at time zone 'America/Argentina/Buenos_Aires')::date, p_categoria) returning id into v_gasto;
  end if;
  insert into public.cobros(user_id, reparacion_id, gasto_id, tipo, concepto, monto, medio, quien) values (v_neg, p_reparacion, v_gasto, p_tipo, left(p_concepto,200), p_monto, p_medio, privado.mi_nombre());
end $$;
create or replace function public.anular_caja(p_cobro uuid, p_motivo text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.cobros;
begin
  select * into c from public.cobros where id = p_cobro and user_id = privado.negocio() and anulado is null for update;
  if not found then raise exception 'Este movimiento ya está anulado'; end if;
  if not ((c.creado_por = auth.uid() and privado.puede('caja')) or privado.ve_finanzas()) then raise exception 'Este movimiento es de otra persona'; end if;
  if c.cierre_id is not null then raise exception 'Esta caja ya se cerró: cargá un movimiento nuevo para corregir'; end if;
  if length(trim(coalesce(p_motivo,''))) < 3 then raise exception 'Contá por qué lo anulás'; end if;
  update public.cobros set anulado = left(trim(p_motivo),200), gasto_id = null where id = c.id;
  delete from public.gastos where id = c.gasto_id;
end $$;
create or replace function public.cerrar_caja(p_contado numeric, p_fondo numeric default 0, p_nota text default null) returns numeric
language plpgsql security definer set search_path = '' as $$
declare v_neg uuid := privado.negocio(); v_tot jsonb; v_esp numeric; v_id uuid := gen_random_uuid(); v_dif numeric;
begin
  if not privado.puede('caja') then raise exception 'Tu usuario no maneja la caja'; end if;
  if p_contado is null or p_contado < 0 or coalesce(p_fondo,0) < 0 then raise exception 'Revisá la plata contada'; end if;
  perform 1 from public.cobros where user_id = v_neg and creado_por = auth.uid() and cierre_id is null for update;
  if not found then raise exception 'No hay movimientos para cerrar'; end if;
  select jsonb_object_agg(medio, t), coalesce(sum(t) filter (where medio = 'Efectivo'), 0) into v_tot, v_esp from (
    select medio, sum(case when anulado is not null then 0 when tipo = 'Ingreso' then monto else -monto end) t from public.cobros where user_id = v_neg and creado_por = auth.uid() and cierre_id is null group by medio) x;
  v_esp := v_esp + coalesce(p_fondo,0); v_dif := p_contado - v_esp;
  if v_dif <> 0 and length(trim(coalesce(p_nota,''))) < 3 then raise exception 'La caja no coincide: contá qué pasó en la nota'; end if;
  insert into public.cierres(id, user_id, persona, quien, totales, fondo, esperado, contado, diferencia, nota) values (v_id, v_neg, auth.uid(), privado.mi_nombre(), v_tot, coalesce(p_fondo,0), v_esp, p_contado, v_dif, nullif(trim(p_nota),''));
  update public.cobros set cierre_id = v_id where user_id = v_neg and creado_por = auth.uid() and cierre_id is null;
  return v_dif;
end $$;
-- Cuánto pagó cada orden, para saber el saldo
create or replace function public.pagos_ordenes() returns table (reparacion_id uuid, pagado numeric) language sql stable security definer set search_path = '' as $$
  select c.reparacion_id, sum(case when c.tipo = 'Ingreso' then c.monto else -c.monto end) from public.cobros c
  where c.user_id = privado.negocio() and c.reparacion_id is not null and c.anulado is null and (privado.recepcion() or privado.puede('caja') or privado.ve_finanzas()) group by 1 $$;
-- La seña de un turno entra a la caja al confirmarlo, y pasa a la orden cuando llega el equipo
create or replace function privado.sena_turno() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'Confirmado' and old.estado = 'A confirmar' and new.sena > 0 and new.comprobante is not null then
    insert into public.cobros(user_id, turno_id, tipo, concepto, monto, medio, creado_por, quien) values (new.user_id, new.id, 'Ingreso', 'Seña de turno: ' || coalesce(new.cliente_nombre,''), new.sena, 'Transferencia', auth.uid(), privado.mi_nombre());
  end if;
  if new.reparacion_id is not null and old.reparacion_id is null then update public.cobros set reparacion_id = new.reparacion_id where turno_id = new.id; end if;
  return null;
end $$;
drop trigger if exists sena_turno on public.turnos;
create trigger sena_turno after update on public.turnos for each row execute function privado.sena_turno();

do $$ declare t text; begin foreach t in array array['entregas','cobros','cierres'] loop
  execute format('drop trigger if exists registrar on public.%I', t);
  execute format('create trigger registrar after insert or update or delete on public.%I for each row execute function privado.registrar()', t); end loop; end $$;
revoke execute on function privado.mi_nombre(), privado.sena_turno() from public, anon;
revoke execute on function public.entregar_stock(uuid,uuid,uuid), public.usar_scrap(uuid,text,text), public.cerrar_repuesto(uuid,boolean,text), public.recibir_devolucion(uuid,boolean,text), public.registrar_caja(text,numeric,text,text,uuid,text), public.anular_caja(uuid,text), public.cerrar_caja(numeric,numeric,text), public.pagos_ordenes() from public, anon;
grant execute on function public.entregar_stock(uuid,uuid,uuid), public.usar_scrap(uuid,text,text), public.cerrar_repuesto(uuid,boolean,text), public.recibir_devolucion(uuid,boolean,text), public.registrar_caja(text,numeric,text,text,uuid,text), public.anular_caja(uuid,text), public.cerrar_caja(numeric,numeric,text), public.pagos_ordenes() to authenticated;

notify pgrst, 'reload schema';


-- ===== fotos_y_compras.sql =====
-- MICROFIX: fotos de frente y dorso con marcas, compras unidas a los turnos fotos que manda el cliente y retiro a domicilio. Va DESPUÉS de repuestos_y_caja.sql.

-- 1) Fotos de ingreso: qué lado es y qué daños se marcaron. Una vez guardadas no se modifican.
alter table public.fotos add column if not exists cara text check (cara in ('frente','dorso'));
alter table public.fotos add column if not exists marcas jsonb not null default '[]' check (jsonb_typeof(marcas) = 'array' and jsonb_array_length(marcas) <= 30 and length(marcas::text) < 8000);
alter policy "crear" on public.fotos with check (user_id = (select privado.negocio()) and exists (select 1 from public.reparaciones r where r.id = reparacion_id) and (momento <> 'ingreso' or (select privado.recepcion())));

-- 2) Compras unidas al turno: una sola por turno, pasa a la orden cuando llega el equipo y se quita si el turno se cae
alter table public.compras add column if not exists turno_id uuid references public.turnos(id) on delete set null;
create unique index if not exists compras_turno on public.compras(turno_id) where turno_id is not null;
create or replace function privado.compra_turno() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.reparacion_id is not null and old.reparacion_id is null then
    update public.compras set reparacion_id = new.reparacion_id where turno_id = new.id and reparacion_id is null and estado <> 'Recibido';
  end if;
  if new.estado is distinct from old.estado and new.estado in ('Rechazado','Cancelado','No vino') then
    delete from public.compras where turno_id = new.id and estado = 'Pendiente';
  end if;
  return null;
end $$;
drop trigger if exists compra_turno on public.turnos;
create trigger compra_turno after update on public.turnos for each row execute function privado.compra_turno();
revoke execute on function privado.compra_turno() from public, anon;

-- 3) Fotos que manda el cliente al pedir turno: solo frente y dorso, una de cada una, durante la primera hora
alter table public.turnos add column if not exists fotos text[] not null default '{}';
grant update (marca, modelo) on public.turnos to authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('turnos','turnos',false,3145728,array['image/jpeg']) on conflict (id) do nothing;
create or replace function privado.turno_acepta_foto(p_ruta text) returns boolean language sql stable security definer set search_path = '' as $$
  select p_ruta ~ '^[0-9a-f]{32}/(frente|dorso)\.jpg$' and exists (select 1 from public.turnos t where t.codigo = split_part(p_ruta,'/',1) and t.estado in ('Reservado','A confirmar') and t.created_at > now() - interval '1 hour') $$;
create or replace function privado.turno_foto_visible(p_codigo text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.turnos t where t.codigo = p_codigo and t.user_id = privado.negocio() and (privado.ve_turnos() or privado.recepcion() or coalesce(t.operario_id = privado.mi_operario(), false))) $$;
revoke execute on function privado.turno_acepta_foto(text), privado.turno_foto_visible(text) from public;
grant execute on function privado.turno_acepta_foto(text) to anon, authenticated;
grant execute on function privado.turno_foto_visible(text) to authenticated;
drop policy if exists "turnos subir" on storage.objects; drop policy if exists "turnos ver" on storage.objects;
create policy "turnos subir" on storage.objects for insert to anon, authenticated with check (bucket_id = 'turnos' and privado.turno_acepta_foto(name));
create policy "turnos ver" on storage.objects for select to authenticated using (bucket_id = 'turnos' and privado.turno_foto_visible((storage.foldername(name))[1]));

-- 4) Retiro a domicilio y datos que se suman después de reservar
alter table public.turnos add column if not exists retiro text check (length(retiro) <= 250);
alter table public.agenda add column if not exists retiro_km numeric not null default 3 check (retiro_km between 0 and 100);
create or replace function public.completar_turno(p_codigo text, p_retiro text default null) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('microfix.quien', 'Cliente', true);
  update public.turnos t set
    fotos = coalesce((select array_agg(split_part(split_part(o.name,'/',2),'.',1) order by o.name desc) from storage.objects o where o.bucket_id = 'turnos' and o.name in (p_codigo || '/frente.jpg', p_codigo || '/dorso.jpg')), '{}'),
    retiro = coalesce(t.retiro, case when t.cliente_id is not null and exists (select 1 from public.agenda a where a.user_id = t.user_id and a.retiro_km > 0) then nullif(left(trim(p_retiro),250),'') end)
    where length(p_codigo) = 32 and t.codigo = p_codigo and t.estado in ('Reservado','A confirmar') and t.created_at > now() - interval '1 hour';
  return found;
end $$;
revoke execute on function public.completar_turno(text,text) from public;
grant execute on function public.completar_turno(text,text) to anon, authenticated;
create or replace function public.opciones_turno() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', coalesce(n.nombre,'Microfix'), 'direccion', n.direccion, 'telefono', n.telefono, 'solo_registrados', a.solo_registrados, 'retiro_km', a.retiro_km,
    'servicios', coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'nombre',s.nombre,'precio_inicial',s.precio_inicial,'sena',s.sena,'condiciones',s.condiciones) order by s.orden, s.nombre)
      from public.servicios s where s.user_id = a.user_id and s.reservable and s.activo), '[]'))
  from public.agenda a left join public.negocio n on n.user_id = a.user_id where a.user_id = privado.negocio_publico() $$;
create or replace function public.ver_turno(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('servicio',t.servicio,'equipo',trim(concat_ws(' ',t.marca,t.modelo)),'inicio',t.inicio,'minutos',t.minutos,'sena',t.sena,'precio_inicial',t.precio_inicial,'condiciones',t.condiciones,'motivo',t.motivo,'retiro',t.retiro,'retiro_km',a.retiro_km,
    'estado', case when t.estado = 'Reservado' and t.created_at < now() - make_interval(mins => a.minutos_espera) then 'Vencido' else t.estado end,
    'vence', t.created_at + make_interval(mins => a.minutos_espera), 'alias', case when t.estado = 'Reservado' then a.alias_pago end, 'titular', case when t.estado = 'Reservado' then a.titular end,
    'nombre', coalesce(n.nombre,'Microfix'), 'direccion', n.direccion, 'telefono', n.telefono)
  from public.turnos t join public.agenda a on a.user_id = t.user_id left join public.negocio n on n.user_id = t.user_id where length(p_codigo) = 32 and t.codigo = p_codigo $$;
notify pgrst, 'reload schema';


-- ===== precio_cliente.sql =====
-- MICROFIX: el cliente registrado ve cuánto sale con su DNI y su celular. Va DESPUÉS de fotos_y_compras.sql.

create or replace function public.mis_ordenes(p_dni text, p_telefono text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  d text := left(regexp_replace(coalesce(p_dni,''), '\D', '', 'g'), 12); t text := right(regexp_replace(coalesce(p_telefono,''), '\D', '', 'g'), 8);
  h json := nullif(current_setting('request.headers', true),'')::json;
  v_ip text := 'precio ' || coalesce(h->>'cf-connecting-ip', trim(split_part(h->>'x-forwarded-for', ',', -1)), '?'); v_dni text := 'precio dni ' || md5(d); v jsonb;
begin
  delete from public.consultas_publicas where momento < now() - interval '1 day';
  if (select count(*) from public.consultas_publicas q where q.ip = v_ip and q.momento > now() - interval '30 minutes') >= 10
    or (select count(*) from public.consultas_publicas q where q.ip = v_dni and q.momento > now() - interval '30 minutes') >= 10 then
    return jsonb_build_object('error', 'intentos'); end if;
  insert into public.consultas_publicas(ip) values (v_ip), (v_dni);
  if length(d) < 7 or length(t) < 8 then return jsonb_build_object('error', 'datos'); end if;
  select jsonb_agg(x order by x.orden desc) into v from (
    select r.codigo, r.nro_orden, trim(concat_ws(' ', r.marca, r.modelo)) equipo, r.tipo, r.estado, r.fecha ingreso, r.presupuesto_estado presupuesto, r.irreparable, r.sin_reparacion,
      nullif(r.precio_total, 0) total, coalesce(nullif((select sum(case when b.tipo = 'Ingreso' then b.monto else -b.monto end) from public.cobros b where b.reparacion_id = r.id and b.anulado is null), 0), r.sena, 0) pagado, r.created_at orden
    from public.reparaciones r left join public.clientes c on c.id = r.cliente_id
    where r.user_id = privado.negocio_publico()
      and d in (regexp_replace(coalesce(r.cliente_dni,''), '\D', '', 'g'), regexp_replace(coalesce(c.dni,''), '\D', '', 'g'))
      and t in (right(regexp_replace(coalesce(r.cliente_tel,''), '\D', '', 'g'), 8), right(regexp_replace(coalesce(c.telefono,''), '\D', '', 'g'), 8))
    order by r.created_at desc limit 5) x;
  return case when v is null then jsonb_build_object('error', 'datos') else jsonb_build_object('ordenes', v) end;
end $$;
revoke execute on function public.mis_ordenes(text, text) from public;
grant execute on function public.mis_ordenes(text, text) to anon, authenticated;
notify pgrst, 'reload schema';


-- ===== precios.sql =====
-- MICROFIX: lista de precios por modelo. Va DESPUÉS de precio_cliente.sql.
-- Valores de referencia de diciembre de 2026, cruzando talleres de Buenos Aires. El gerente los cambia desde Precios y turnos.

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


-- ===== registro_web.sql =====
-- MICROFIX: registro de clientes desde la web, con confirmación del local. Va DESPUÉS de precios.sql.

create table if not exists public.registros (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), nombre text not null, dni text not null, telefono text not null,
  pedido jsonb not null default '{}' check (length(pedido::text) < 4000), retiro text check (length(retiro) <= 250), estado text not null default 'Pendiente' check (estado in ('Pendiente','Aprobado','Rechazado')), motivo text, created_at timestamptz not null default now()
);
create unique index if not exists registros_pendiente on public.registros(user_id, dni) where estado = 'Pendiente';
alter table public.registros enable row level security;
revoke all on public.registros from anon, authenticated;
grant select on public.registros to authenticated;
create policy "ver" on public.registros for select to authenticated using (user_id = (select privado.negocio()) and ((select privado.ve_turnos()) or (select privado.recepcion())));

-- El cliente pide el alta. Siempre se le contesta lo mismo, para no revelar quién está registrado
create or replace function public.solicitar_registro(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_neg uuid := privado.negocio_publico(); n text := left(trim(coalesce(p->>'nombre','')),80); d text := regexp_replace(coalesce(p->>'dni',''),'\D','','g'); t text := regexp_replace(coalesce(p->>'telefono',''),'\D','','g');
  h json := nullif(current_setting('request.headers', true),'')::json; v_ip text := 'registro ' || coalesce(h->>'cf-connecting-ip', trim(split_part(h->>'x-forwarded-for', ',', -1)), '?');
begin
  delete from public.consultas_publicas where momento < now() - interval '1 day';
  if (select count(*) from public.consultas_publicas q where q.ip = v_ip and q.momento > now() - interval '1 hour') >= 4 or (select count(*) from public.registros where user_id = v_neg and estado = 'Pendiente') >= 200 then
    return jsonb_build_object('error','Hubo muchos pedidos. Escribinos por WhatsApp.'); end if;
  insert into public.consultas_publicas(ip) values (v_ip);
  if length(n) < 3 then return jsonb_build_object('error','Falta tu nombre y apellido.'); end if;
  if length(d) not between 7 and 8 or length(t) not between 10 and 13 then return jsonb_build_object('error','Revisá el DNI y el celular con código de área.'); end if;
  if length(p::text) > 3500 then return jsonb_build_object('error','El texto es muy largo.'); end if;
  perform set_config('microfix.quien', 'Cliente', true);
  insert into public.registros(user_id, nombre, dni, telefono, pedido, retiro)
  values (v_neg, n, d, t, jsonb_strip_nulls(jsonb_build_object('servicio',p->'servicio','marca',p->'marca','modelo',p->'modelo','detalle',p->'detalle','inicio',p->'inicio','servicio_nombre',(select s.nombre from public.servicios s where s.user_id = v_neg and s.id::text = p->>'servicio'))), nullif(left(trim(p->>'retiro'),250),''))
  on conflict (user_id, dni) where estado = 'Pendiente' do update set nombre = excluded.nombre, telefono = excluded.telefono, pedido = excluded.pedido, retiro = excluded.retiro, created_at = now();
  return jsonb_build_object('ok', true);
end $$;
-- El local confirma: se crea el cliente y, si el horario sigue libre, queda reservado esperando la seña
create or replace function public.resolver_registro(p_id uuid, p_aprobar boolean, p_motivo text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.registros; c public.clientes; v jsonb := '{}';
begin
  if not (privado.ve_turnos() or privado.recepcion()) then raise exception 'Tu usuario no confirma registros'; end if;
  select * into r from public.registros where id = p_id and user_id = privado.negocio() and estado = 'Pendiente' for update;
  if not found then raise exception 'Este registro ya se resolvió'; end if;
  if not p_aprobar then update public.registros set estado = 'Rechazado', motivo = left(trim(p_motivo),300) where id = r.id; return v; end if;
  select * into c from public.clientes where user_id = r.user_id and regexp_replace(coalesce(dni,''),'\D','','g') = r.dni order by created_at limit 1;
  if c.id is not null and coalesce(c.telefono,'') <> '' and right(regexp_replace(c.telefono,'\D','','g'),8) <> right(r.telefono,8) then
    raise exception 'Ese DNI ya es de % con otro celular. Confirmá con el cliente y corregilo en Clientes.', c.nombre; end if;
  if c.id is null then insert into public.clientes(user_id, nombre, dni, telefono) values (r.user_id, r.nombre, r.dni, r.telefono);
  elsif coalesce(c.telefono,'') = '' then update public.clientes set telefono = r.telefono where id = c.id; end if;
  update public.registros set estado = 'Aprobado' where id = r.id;
  if r.pedido ? 'inicio' and r.pedido->>'inicio' <> '' then
    v := public.reservar_turno(r.pedido || jsonb_build_object('dni', r.dni, 'telefono', r.telefono, 'nombre', r.nombre, 'acepta', true));
    if v ? 'codigo' and r.retiro is not null then update public.turnos set retiro = r.retiro where codigo = v->>'codigo'; end if;
  end if;
  return v;
end $$;
create or replace function public.opciones_turno() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', coalesce(n.nombre,'Microfix'), 'direccion', n.direccion, 'telefono', n.telefono, 'horario', n.horario, 'solo_registrados', a.solo_registrados, 'retiro_km', a.retiro_km,
    'servicios', coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'nombre',s.nombre,'tipo',s.tipo,'precio_inicial',s.precio_inicial,'sena',s.sena,'condiciones',s.condiciones) order by s.orden, s.nombre)
      from public.servicios s where s.user_id = a.user_id and s.reservable and s.activo), '[]'))
  from public.agenda a left join public.negocio n on n.user_id = a.user_id where a.user_id = privado.negocio_publico() $$;
revoke execute on function public.solicitar_registro(jsonb), public.resolver_registro(uuid, boolean, text) from public, anon;
grant execute on function public.solicitar_registro(jsonb) to anon, authenticated;
grant execute on function public.resolver_registro(uuid, boolean, text) to authenticated;
create trigger registrar after insert or update or delete on public.registros for each row execute function privado.registrar();
notify pgrst, 'reload schema';


-- ===== envios.sql =====
-- MICROFIX: retiros y entregas en franjas fijas, encadenadas con la reparación. Va DESPUÉS de registro_web.sql.

alter table public.agenda add column if not exists franjas_envio jsonb not null default '[["08:00","10:00"],["19:00","22:00"]]' check (jsonb_typeof(franjas_envio) = 'array' and jsonb_array_length(franjas_envio) <= 4);
alter table public.agenda add column if not exists cupo_envios int not null default 4 check (cupo_envios between 1 and 50);
alter table public.turnos add column if not exists retira_desde timestamptz, add column if not exists retira_hasta timestamptz, add column if not exists entrega_desde timestamptz, add column if not exists entrega_hasta timestamptz;
create index if not exists turnos_retira on public.turnos(user_id, retira_desde) where retira_desde is not null;
create index if not exists turnos_entrega on public.turnos(user_id, entrega_desde) where entrega_desde is not null;
grant update (entrega_desde, entrega_hasta) on public.turnos to authenticated;

-- Próximas franjas con lugar, solo en días que el local abre
create or replace function privado.franjas(p_neg uuid, p_desde timestamptz) returns table (desde timestamptz, hasta timestamptz) language sql stable security definer set search_path = '' as $$
  select v.d, v.h from public.agenda a, generate_series(0, 21) g,
    lateral (select (p_desde at time zone 'America/Argentina/Buenos_Aires')::date + g as dia) x, jsonb_array_elements(a.franjas_envio) f,
    lateral (select (x.dia + (f->>0)::time) at time zone 'America/Argentina/Buenos_Aires' d, (x.dia + (f->>1)::time) at time zone 'America/Argentina/Buenos_Aires' h) v
  where a.user_id = p_neg and jsonb_array_length(coalesce(a.horario->(extract(dow from x.dia)::int::text), '[]')) > 0 and x.dia <> all(a.dias_cerrados) and v.d >= p_desde
    and (select count(*) from public.turnos t where t.user_id = p_neg and v.d in (t.retira_desde, t.entrega_desde) and (t.estado in ('A confirmar','Confirmado','Cumplido') or (t.estado = 'Reservado' and t.created_at > now() - make_interval(mins => a.minutos_espera)))) < a.cupo_envios
  order by 1 $$;
create or replace function public.entregas_envio(p_desde timestamptz) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('desde', x.desde, 'hasta', x.hasta) order by x.desde), '[]') from (select * from privado.franjas(privado.negocio_publico(), greatest(p_desde, now())) limit 2) x $$;
-- Cada retiro trae la reparación que le sigue: el primer horario libre del taller dentro de las 20 horas
create or replace function public.retiros_envio(p_servicio uuid, p_marca text, p_modelo text) returns table (desde timestamptz, hasta timestamptz, inicio timestamptz, minutos int, entregas jsonb) language sql stable security definer set search_path = '' as $$
  with a as (select * from public.agenda where user_id = privado.negocio_publico() and retiro_km > 0), l as (select * from public.turnos_libres(p_servicio, p_marca, p_modelo))
  select f.desde, f.hasta, t.inicio, t.minutos, public.entregas_envio(t.inicio + make_interval(mins => t.minutos)) from a, privado.franjas(a.user_id, now() + make_interval(hours => a.anticipacion_horas)) f,
    lateral (select l.inicio, l.minutos from l where l.inicio >= f.hasta and l.inicio < f.hasta + interval '20 hours' order by 1 limit 1) t
  where f.desde < now() + make_interval(days => a.dias) order by 1 limit 20 $$;

-- Pedir turno con o sin envío. Todo se controla acá, no en el navegador
create or replace function public.pedir_turno(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_modo text := coalesce(p->>'envio',''); v_dir text := left(trim(coalesce(p->>'direccion','')),200); s public.servicios; r record; v_ini timestamptz; v_ent jsonb; e jsonb; v jsonb; v_coordinar boolean;
begin
  if v_modo = '' then return public.reservar_turno(p); end if;
  if v_modo not in ('ambos','retiro','entrega') or not exists (select 1 from public.agenda where user_id = privado.negocio_publico() and retiro_km > 0) then return jsonb_build_object('error','Por ahora no hacemos envíos.'); end if;
  if length(v_dir) < 8 then return jsonb_build_object('error','Escribí la dirección completa.'); end if;
  perform pg_advisory_xact_lock(hashtext('turnos'));
  begin
    select * into s from public.servicios where id = (p->>'servicio')::uuid and user_id = privado.negocio_publico();
    if v_modo in ('ambos','retiro') then
      select * into r from public.retiros_envio(s.id, p->>'marca', p->>'modelo') x where x.desde = (p->>'retira_desde')::timestamptz;
      if not found then return jsonb_build_object('error','Esa franja de retiro se completó. Elegí otra.'); end if;
      v_ini := r.inicio; v_ent := r.entregas;
    else
      v_ini := (p->>'inicio')::timestamptz; v_ent := public.entregas_envio(v_ini + make_interval(mins => privado.minutos_de(s, p->>'marca', p->>'modelo')));
    end if;
    -- Placa y equipos mojados no tienen un tiempo fijo: la entrega se coordina después
    v_coordinar := s.tipo in ('Placa / Componentes','Limpieza química');
    if v_modo <> 'retiro' and not v_coordinar then
      select x into e from jsonb_array_elements(v_ent) x where (x->>'desde')::timestamptz = (p->>'entrega_desde')::timestamptz;
      if e is null then return jsonb_build_object('error','Esa franja de entrega se completó. Elegí otra.'); end if;
    end if;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then return jsonb_build_object('error','Elegí el horario de nuevo.'); end;
  v := public.reservar_turno(p || jsonb_build_object('inicio', v_ini));
  if v ? 'codigo' then
    update public.turnos set retiro = case v_modo when 'ambos' then 'Retirar y entregar: ' when 'retiro' then 'Retirar: ' else 'Entregar: ' end || v_dir,
      retira_desde = case when v_modo <> 'entrega' then r.desde end, retira_hasta = case when v_modo <> 'entrega' then r.hasta end,
      entrega_desde = (e->>'desde')::timestamptz, entrega_hasta = (e->>'hasta')::timestamptz where codigo = v->>'codigo';
  end if;
  return v;
exception when undefined_column or object_not_in_prerequisite_state then return jsonb_build_object('error','Elegí el horario de nuevo.');
end $$;

create or replace function public.solicitar_registro(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_neg uuid := privado.negocio_publico(); n text := left(trim(coalesce(p->>'nombre','')),80); d text := regexp_replace(coalesce(p->>'dni',''),'\D','','g'); t text := regexp_replace(coalesce(p->>'telefono',''),'\D','','g');
  h json := nullif(current_setting('request.headers', true),'')::json; v_ip text := 'registro ' || coalesce(h->>'cf-connecting-ip', trim(split_part(h->>'x-forwarded-for', ',', -1)), '?');
begin
  delete from public.consultas_publicas where momento < now() - interval '1 day';
  if (select count(*) from public.consultas_publicas q where q.ip = v_ip and q.momento > now() - interval '1 hour') >= 4 or (select count(*) from public.registros where user_id = v_neg and estado = 'Pendiente') >= 200 then
    return jsonb_build_object('error','Hubo muchos pedidos. Escribinos por WhatsApp.'); end if;
  insert into public.consultas_publicas(ip) values (v_ip);
  if length(n) < 3 then return jsonb_build_object('error','Falta tu nombre y apellido.'); end if;
  if length(d) not between 7 and 8 or length(t) not between 10 and 13 then return jsonb_build_object('error','Revisá el DNI y el celular con código de área.'); end if;
  if length(p::text) > 3500 then return jsonb_build_object('error','El texto es muy largo.'); end if;
  perform set_config('microfix.quien', 'Cliente', true);
  insert into public.registros(user_id, nombre, dni, telefono, pedido, retiro)
  values (v_neg, n, d, t, jsonb_strip_nulls(jsonb_build_object('servicio',p->'servicio','marca',p->'marca','modelo',p->'modelo','detalle',p->'detalle','inicio',p->'inicio','envio',p->'envio','direccion',p->'direccion','retira_desde',p->'retira_desde','entrega_desde',p->'entrega_desde','servicio_nombre',(select s.nombre from public.servicios s where s.user_id = v_neg and s.id::text = p->>'servicio'))), nullif(left(trim(p->>'retiro'),250),''))
  on conflict (user_id, dni) where estado = 'Pendiente' do update set nombre = excluded.nombre, telefono = excluded.telefono, pedido = excluded.pedido, retiro = excluded.retiro, created_at = now();
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.resolver_registro(p_id uuid, p_aprobar boolean, p_motivo text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.registros; c public.clientes; v jsonb := '{}';
begin
  if not (privado.ve_turnos() or privado.recepcion()) then raise exception 'Tu usuario no confirma registros'; end if;
  select * into r from public.registros where id = p_id and user_id = privado.negocio() and estado = 'Pendiente' for update;
  if not found then raise exception 'Este registro ya se resolvió'; end if;
  if not p_aprobar then update public.registros set estado = 'Rechazado', motivo = left(trim(p_motivo),300) where id = r.id; return v; end if;
  select * into c from public.clientes where user_id = r.user_id and regexp_replace(coalesce(dni,''),'\D','','g') = r.dni order by created_at limit 1;
  if c.id is not null and coalesce(c.telefono,'') <> '' and right(regexp_replace(c.telefono,'\D','','g'),8) <> right(r.telefono,8) then
    raise exception 'Ese DNI ya es de % con otro celular. Confirmá con el cliente y corregilo en Clientes.', c.nombre; end if;
  if c.id is null then insert into public.clientes(user_id, nombre, dni, telefono) values (r.user_id, r.nombre, r.dni, r.telefono);
  elsif coalesce(c.telefono,'') = '' then update public.clientes set telefono = r.telefono where id = c.id; end if;
  update public.registros set estado = 'Aprobado' where id = r.id;
  if coalesce(r.pedido->>'inicio','') <> '' then v := public.pedir_turno(r.pedido || jsonb_build_object('dni', r.dni, 'telefono', r.telefono, 'nombre', r.nombre, 'acepta', true)); end if;
  return v;
end $$;
create or replace function public.ver_turno(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('servicio',t.servicio,'equipo',trim(concat_ws(' ',t.marca,t.modelo)),'inicio',t.inicio,'minutos',t.minutos,'sena',t.sena,'precio_inicial',t.precio_inicial,'condiciones',t.condiciones,'motivo',t.motivo,'retiro',t.retiro,'retiro_km',a.retiro_km,
    'retira_desde',t.retira_desde,'retira_hasta',t.retira_hasta,'entrega_desde',t.entrega_desde,'entrega_hasta',t.entrega_hasta,
    'estado', case when t.estado = 'Reservado' and t.created_at < now() - make_interval(mins => a.minutos_espera) then 'Vencido' else t.estado end,
    'vence', t.created_at + make_interval(mins => a.minutos_espera), 'alias', case when t.estado = 'Reservado' then a.alias_pago end, 'titular', case when t.estado = 'Reservado' then a.titular end,
    'nombre', coalesce(n.nombre,'Microfix'), 'direccion', n.direccion, 'telefono', n.telefono)
  from public.turnos t join public.agenda a on a.user_id = t.user_id left join public.negocio n on n.user_id = t.user_id where length(p_codigo) = 32 and t.codigo = p_codigo $$;
revoke execute on function privado.franjas(uuid, timestamptz), public.entregas_envio(timestamptz), public.retiros_envio(uuid, text, text), public.pedir_turno(jsonb) from public;
grant execute on function public.entregas_envio(timestamptz), public.retiros_envio(uuid, text, text), public.pedir_turno(jsonb) to anon, authenticated;

insert into public.servicios(user_id, orden, nombre, tipo, minutos_presion, minutos_pegado, minutos_iphone, reservable, condiciones)
select privado.negocio_publico(), 6, 'Revisión: no enciende', 'Placa / Componentes', 60, 60, 60, true, E'• Primero lo revisamos y te decimos qué tiene.\n• Te pasamos el presupuesto y no avanzamos sin tu OK.\n• Reparar la placa puede llevar más de un día.\n• Algunos equipos no se pueden recuperar: si pasa, te avisamos.'
where privado.negocio_publico() is not null and not exists (select 1 from public.servicios where user_id = privado.negocio_publico() and tipo = 'Placa / Componentes');
notify pgrst, 'reload schema';


-- ===== numeros_unicos.sql =====
-- Números repetidos: conserva el del gerente (y el más viejo); los demás siguen la numeración.
with x as (
  select r.id, r.nro_orden, row_number() over (partition by r.user_id, r.nro_orden order by (r.creado_por = r.user_id) desc, r.created_at, r.id) n
  from public.reparaciones r where r.nro_orden ~ '^ORD-\d+$'
), m as (select r.user_id, max(substring(x.nro_orden from 5)::int) t from x join public.reparaciones r on r.id = x.id group by 1),
nuevos as (select x.id, x.nro_orden viejo, 'ORD-' || lpad((m.t + row_number() over (partition by r.user_id order by r.created_at, r.id))::text, 4, '0') nuevo
  from x join public.reparaciones r on r.id = x.id join m on m.user_id = r.user_id where x.n > 1)
update public.reparaciones r set nro_orden = n.nuevo, notas = concat_ws(E'\n', nullif(r.notas,''), 'Nº anterior: ' || n.viejo)
from nuevos n where n.id = r.id;
create unique index reparaciones_nro_unico on public.reparaciones(user_id, nro_orden);


-- ===== guardia.sql =====
-- MICROFIX: guardia 24 h para equipos mojados y cobro con Mercado Pago. Va DESPUÉS de envios.sql.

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


-- ===== guardia_viaje.sql =====
-- MICROFIX: guardia por localidad con tiempo de viaje desde Ezpeleta, y quién está de turno. Va DESPUÉS de guardia.sql.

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


-- ===== niveles.sql =====
-- MICROFIX: nivel de ayuda de cada persona y avance según lo que ya hizo. Va DESPUÉS de guardia_viaje.sql.
-- El nivel cambia la ayuda que se muestra, nunca los permisos.

alter table public.equipo add column if not exists nivel_tecnico int check (nivel_tecnico between 1 and 3);
alter table public.equipo add column if not exists nivel_admin int check (nivel_admin between 1 and 3);

create index if not exists movimientos_quien on public.movimientos(dueno_id, quien);
create or replace function privado.hechos(p_dueno uuid, p_quien text) returns jsonb language sql stable security definer set search_path = '' as $$
  with m as (select tabla, accion, detalle, detalle->'estado'->>1 e from public.movimientos where dueno_id = p_dueno and quien = p_quien)
  select jsonb_build_object(
    'ingreso', count(*) filter (where tabla = 'reparaciones' and accion = 'Alta'),
    'diagnostico', count(*) filter (where tabla = 'reparaciones' and accion = 'Cambio' and e in ('Presupuestado','En reparación')),
    'terminado', count(*) filter (where tabla = 'reparaciones' and accion = 'Cambio' and e in ('Listo','Sin solución')),
    'aviso', count(*) filter (where tabla = 'reparaciones' and accion = 'Cambio' and (detalle ? 'ultima_novedad' or e = 'Cliente notificado')),
    'entrega', count(*) filter (where tabla = 'reparaciones' and accion = 'Cambio' and e = 'Entregado'),
    'turno', count(*) filter (where tabla = 'turnos' and accion = 'Cambio' and e in ('Confirmado','Rechazado')),
    'compra', count(*) filter (where tabla = 'compras' and accion = 'Cambio' and e in ('Pedido','Recibido','No se consigue')),
    'repuesto', count(*) filter (where tabla = 'entregas' and accion = 'Cambio' and e in ('Usado','A devolver')),
    'cobro', count(*) filter (where tabla = 'cobros' and accion = 'Alta'),
    'cierre', count(*) filter (where tabla = 'cierres' and accion = 'Alta')) from m $$;

create or replace function public.mi_guia() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('tecnico', a.nivel_tecnico, 'admin', a.nivel_admin, 'hechos', privado.hechos(a.dueno_id, coalesce(nullif(a.nombre,''), a.email)))
  from privado.acceso() a where a.id is not null $$;
create or replace function public.guardar_nivel(p_tecnico int, p_admin int) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or (privado.acceso()).id is null then raise exception 'No tenés acceso.'; end if;
  update public.equipo set nivel_tecnico = coalesce(p_tecnico, nivel_tecnico), nivel_admin = coalesce(p_admin, nivel_admin) where user_id = auth.uid() and activo;
end $$;
create or replace function public.guia_equipo() returns table (id uuid, hechos jsonb) language sql stable security definer set search_path = '' as $$
  select e.id, privado.hechos(e.dueno_id, coalesce(nullif(e.nombre,''), e.email)) from public.equipo e where privado.es_gerente() and e.dueno_id = privado.negocio() and e.activo $$;
revoke execute on function privado.hechos(uuid, text) from public;
revoke execute on function public.mi_guia(), public.guardar_nivel(int, int), public.guia_equipo() from public, anon;
grant execute on function public.mi_guia(), public.guardar_nivel(int, int), public.guia_equipo() to authenticated;
notify pgrst, 'reload schema';


-- ===== versiones.sql =====
-- MICROFIX: varios talleres separados, versiones de la herramienta, gremio, externos y novedades. Va DESPUÉS de niveles.sql.

-- 1) Versión y dirección web de cada taller. Sin módulos cargados se ve todo
alter table public.negocio add column if not exists version int not null default 4 check (version between 1 and 4);
alter table public.negocio add column if not exists modulos text[];
alter table public.negocio add column if not exists slug text unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,39}$');
alter table public.negocio add column if not exists instagram text;

-- El taller principal es el dueño de la herramienta
create or replace function privado.principal() returns uuid language sql stable security definer set search_path = '' as $$ select dueno_id from public.equipo where user_id = dueno_id order by created_at limit 1 $$;
create or replace function privado.es_plataforma() returns boolean language sql stable security definer set search_path = '' as $$ select coalesce(privado.es_gerente() and privado.negocio() = privado.principal(), false) $$;
-- La web pública dice de qué taller es. Si ese taller no existe devuelve vacío, nunca otro taller
create or replace function privado.negocio_publico() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v text := substring(nullif(current_setting('request.headers', true),'')::json->>'x-client-info' from '^taller/([a-z0-9-]+)$');
begin
  if v is not null then return (select n.user_id from public.negocio n where n.slug = v); end if;
  return coalesce(privado.negocio(), privado.principal());
end $$;
create or replace function public.taller_publico() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('slug', n.slug, 'nombre', coalesce(n.nombre,'Microfix'), 'modulos', n.modulos, 'telefono', n.telefono, 'instagram', n.instagram, 'principal', x.id = privado.principal())
  from (select privado.negocio_publico() id) x left join public.negocio n on n.user_id = x.id where x.id is not null $$;

create or replace function public.elegir_version(p_version int, p_modulos text[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not privado.es_gerente() then raise exception 'Solo el gerente puede elegir la versión.'; end if;
  if p_modulos is null or not p_modulos <@ array['tareas','turnos','caja','equipo','gremio','repuestos','areas','finanzas','guardia','externos'] then raise exception 'Esa función no existe.'; end if;
  insert into public.negocio(user_id, version, modulos) values (privado.negocio(), p_version, p_modulos) on conflict (user_id) do update set version = excluded.version, modulos = excluded.modulos;
end $$;
create or replace function public.mi_guia() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('tecnico', a.nivel_tecnico, 'admin', a.nivel_admin, 'hechos', privado.hechos(a.dueno_id, coalesce(nullif(a.nombre,''), a.email)),
    'version', coalesce(n.version, 4), 'modulos', n.modulos, 'taller', n.nombre, 'slug', n.slug, 'plataforma', privado.es_plataforma(), 'principal', a.dueno_id = privado.principal())
  from privado.acceso() a left join public.negocio n on n.user_id = a.dueno_id where a.id is not null $$;

-- 2) Alta de un taller nuevo: la hace la función del servidor "invitar", a pedido del taller principal
create or replace function public.alta_taller(p_user uuid, p_email text, p_nombre text, p_taller text, p_slug text, p_version int, p_modulos text[]) returns void language plpgsql security definer set search_path = '' as $$
declare v_op uuid;
begin
  if exists (select 1 from public.equipo where user_id = p_user) then raise exception 'Esa persona ya pertenece a un taller.'; end if;
  insert into public.operarios(user_id, nombre, telefono, rol) values (p_user, p_nombre, '', 'Técnico') returning id into v_op;
  insert into public.equipo(dueno_id, user_id, nombre, email, rol, operario_id) values (p_user, p_user, p_nombre, lower(p_email), 'gerente', v_op);
  insert into public.negocio(user_id, nombre, slug, version, modulos) values (p_user, p_taller, p_slug, p_version, p_modulos);
  insert into public.agenda(user_id) values (p_user) on conflict do nothing;
  insert into public.servicios(user_id, orden, nombre, tipo, minutos_presion, minutos_pegado, minutos_iphone, reservable, condiciones)
    select p_user, orden, nombre, tipo, minutos_presion, minutos_pegado, minutos_iphone, reservable, condiciones from public.servicios where user_id = privado.principal();
end $$;
create or replace function public.talleres() returns table (nombre text, slug text, version int, personas bigint, ordenes bigint, desde timestamptz) language sql stable security definer set search_path = '' as $$
  select n.nombre, n.slug, n.version, (select count(*) from public.equipo e where e.dueno_id = n.user_id and e.activo), (select count(*) from public.reparaciones r where r.user_id = n.user_id and r.created_at > now() - interval '30 days'), (select e.created_at from public.equipo e where e.user_id = n.user_id)
  from public.negocio n where privado.es_plataforma() order by 6 $$;

-- 3) Lo que hasta ahora suponía un solo taller
alter table public.zonas_guardia add column if not exists user_id uuid references auth.users(id);
update public.zonas_guardia set user_id = privado.principal() where user_id is null;
alter policy "ver" on public.zonas_guardia using (user_id = (select privado.negocio()));
alter policy "editar" on public.zonas_guardia using (user_id = (select privado.negocio()) and (select privado.es_gerente())) with check (user_id = (select privado.negocio()));
create or replace function public.opciones_guardia() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('activa', a.guardia_activa and coalesce(a.guardia_telefono,'') <> '' and exists (select 1 from public.zonas_guardia z where z.user_id = a.user_id and z.activa), 'precio', a.guardia_precio, 'condiciones', a.guardia_condiciones, 'demora', a.guardia_demora, 'salida', a.guardia_salida, 'telefono', n.telefono, 'titular_legal', n.titular_legal, 'cuit', n.cuit, 'direccion', n.direccion, 'mp', a.mp_activo,
    'zonas', case when a.guardia_activa then (select jsonb_agg(jsonb_build_object('partido', z.partido, 'localidad', z.localidad, 'viaje', to_jsonb(privado.viaje(z.minutos, a.guardia_salida))) order by z.partido = 'CABA', z.partido, z.localidad) from public.zonas_guardia z where z.user_id = a.user_id and z.activa) end)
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
  select * into z from public.zonas_guardia x where x.user_id = a.user_id and x.partido = p->>'partido' and x.localidad = p->>'localidad' and x.activa;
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
-- La cuenta de Mercado Pago conectada es la del taller principal: ningún otro puede cobrar con ella
create or replace function privado.cuidar_mp() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.mp_activo and new.user_id <> privado.principal() then raise exception 'El cobro con tarjeta todavía no está disponible para este taller.'; end if;
  return new;
end $$;
drop trigger if exists cuidar_mp on public.agenda;
create trigger cuidar_mp before insert or update on public.agenda for each row execute function privado.cuidar_mp();
-- Sin el módulo de repuestos no se arman compras solas al confirmar un turno
create or replace function privado.sin_compras() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.negocio n where n.user_id = new.user_id and n.modulos is not null and not 'repuestos' = any(n.modulos)) then return null; end if;
  return new;
end $$;
drop trigger if exists sin_compras on public.compras;
create trigger sin_compras before insert on public.compras for each row when (new.turno_id is not null) execute function privado.sin_compras();

-- 4) Gremio, externos y desde cuándo está en cada estado
alter table public.clientes add column if not exists tipo text not null default 'final' check (tipo in ('final','gremio'));
alter table public.operarios add column if not exists externo boolean not null default false;
alter table public.reparaciones add column if not exists estado_desde timestamptz;
create or replace function privado.estado_desde() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.estado_desde := now(); elsif new.estado is distinct from old.estado then new.estado_desde := now(); end if;
  return new;
end $$;
drop trigger if exists zz_estado_desde on public.reparaciones;
create trigger zz_estado_desde before insert or update on public.reparaciones for each row execute function privado.estado_desde();

revoke execute on function privado.principal(), privado.es_plataforma(), privado.cuidar_mp(), privado.sin_compras(), privado.estado_desde() from public;
revoke execute on function public.elegir_version(int, text[]), public.talleres() from public, anon;
grant execute on function public.elegir_version(int, text[]), public.talleres() to authenticated;
revoke execute on function public.alta_taller(uuid, text, text, text, text, int, text[]) from public, anon, authenticated;
grant execute on function public.alta_taller(uuid, text, text, text, text, int, text[]) to service_role;
revoke execute on function public.taller_publico() from public;
grant execute on function public.taller_publico() to anon, authenticated;
notify pgrst, 'reload schema';


-- ===== gremio.sql =====
-- MICROFIX: descuento para clientes del gremio. Va DESPUÉS de versiones.sql.

alter table public.agenda add column if not exists gremio_descuento numeric not null default 0 check (gremio_descuento between 0 and 90);
update public.agenda set gremio_descuento = 30 where user_id = privado.principal() and gremio_descuento = 0;
-- La orden recuerda si era del gremio cuando entró
alter table public.reparaciones add column if not exists gremio boolean not null default false;
create or replace function privado.orden_gremio() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.cliente_id is distinct from old.cliente_id then
    new.gremio := coalesce((select c.tipo = 'gremio' from public.clientes c where c.id = new.cliente_id and c.user_id = new.user_id), false);
  else new.gremio := old.gremio; end if;
  return new;
end $$;
drop trigger if exists zz_orden_gremio on public.reparaciones;
create trigger zz_orden_gremio before insert or update on public.reparaciones for each row execute function privado.orden_gremio();
-- Un turno del gremio ya nace con su precio. Se redondea a $100
create or replace function privado.precio_en_turno() returns trigger language plpgsql security definer set search_path = '' as $$
declare l public.precios; d numeric;
begin
  if new.guardia or (tg_op = 'UPDATE' and (new.marca, new.modelo) is not distinct from (old.marca, old.modelo)) then return new; end if;
  l := privado.precio_de(new.user_id, new.tipo, new.marca, new.modelo);
  new.precio_inicial := coalesce(case when new.detalle like '%Calidad superior%' then l.precio_mejor end, l.precio, (select s.precio_inicial from public.servicios s where s.id = new.servicio_id));
  select a.gremio_descuento into d from public.clientes c join public.agenda a on a.user_id = c.user_id where c.id = new.cliente_id and c.user_id = new.user_id and c.tipo = 'gremio';
  if d > 0 then new.precio_inicial := round(new.precio_inicial * (1 - d / 100), -2); end if;
  return new;
end $$;
create or replace function public.mi_guia() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('tecnico', a.nivel_tecnico, 'admin', a.nivel_admin, 'hechos', privado.hechos(a.dueno_id, coalesce(nullif(a.nombre,''), a.email)),
    'version', coalesce(n.version, 4), 'modulos', n.modulos, 'taller', n.nombre, 'slug', n.slug, 'plataforma', privado.es_plataforma(), 'principal', a.dueno_id = privado.principal(),
    'gremio_descuento', coalesce((select g.gremio_descuento from public.agenda g where g.user_id = a.dueno_id), 0))
  from privado.acceso() a left join public.negocio n on n.user_id = a.dueno_id where a.id is not null $$;
revoke execute on function privado.orden_gremio() from public;
notify pgrst, 'reload schema';


-- ===== catalogos_propios.sql =====
-- Tipos de reparación y modelos que agrega cada taller, y ayudas que cada persona ya no quiere ver

alter table public.equipo add column if not exists ayudas_ocultas text[] not null default '{}';

create table if not exists public.tipos_propios (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default privado.negocio() references auth.users(id),
  nombre text not null check (nombre = btrim(nombre) and length(nombre) between 3 and 60 and lower(nombre) <> 'otro'),
  area text not null check (area in ('recepcion','microelectronica','remanufactura','piezas')),
  categoria text check (categoria in ('Pantallas','Vidrios','Baterías','Conectores','Cámaras','Otros')),
  created_at timestamptz not null default now()
);
create unique index if not exists tipos_propios_unico on public.tipos_propios (user_id, lower(nombre));
create table if not exists public.modelos_propios (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default privado.negocio() references auth.users(id),
  marca text not null check (marca = btrim(marca) and length(marca) between 2 and 40),
  modelo text not null check (modelo = btrim(modelo) and length(modelo) between 1 and 80),
  created_at timestamptz not null default now()
);
create unique index if not exists modelos_propios_unico on public.modelos_propios (user_id, lower(marca), lower(modelo));

-- Todo el equipo del taller los ve y los agrega. Borrar, solo el gerente. Nadie ve los de otro taller
do $$ declare t text; begin foreach t in array array['tipos_propios','modelos_propios'] loop
  execute format('alter table public.%I enable row level security', t);
  execute format('revoke all on public.%I from anon, authenticated', t);
  execute format('grant select, insert, delete on public.%I to authenticated', t);
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t) then
    execute format('create policy "ver" on public.%I for select to authenticated using (user_id = (select privado.negocio()))', t);
    execute format('create policy "crear" on public.%I for insert to authenticated with check (user_id = (select privado.negocio()))', t);
    execute format('create policy "borrar" on public.%I for delete to authenticated using (user_id = (select privado.negocio()) and (select privado.es_gerente()))', t);
    execute format('create trigger registrar after insert or update or delete on public.%I for each row execute function privado.registrar()', t);
  end if;
end loop; end $$;

create or replace function public.ocultar_ayuda(p_tab text, p_ocultar boolean) returns text[] language plpgsql security definer set search_path = '' as $$
declare v text[];
begin
  if auth.uid() is null or (privado.acceso()).id is null then raise exception 'No tenés acceso.'; end if;
  if p_tab is not null and p_tab !~ '^[a-z]{2,20}$' then raise exception 'Esa ayuda no existe.'; end if;
  -- Sin pantalla y sin ocultar: vuelven a mostrarse todas
  update public.equipo set ayudas_ocultas = case when p_tab is null then case when p_ocultar then ayudas_ocultas else '{}'::text[] end
    when p_ocultar then (array_append(array_remove(ayudas_ocultas, p_tab), p_tab))[1:40] else array_remove(ayudas_ocultas, p_tab) end
  where user_id = auth.uid() and activo returning ayudas_ocultas into v;
  return v;
end $$;
revoke execute on function public.ocultar_ayuda(text, boolean) from public, anon;
grant execute on function public.ocultar_ayuda(text, boolean) to authenticated;

create or replace function public.mi_guia() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('tecnico', a.nivel_tecnico, 'admin', a.nivel_admin, 'hechos', privado.hechos(a.dueno_id, coalesce(nullif(a.nombre,''), a.email)),
    'version', coalesce(n.version, 4), 'modulos', n.modulos, 'taller', n.nombre, 'slug', n.slug, 'plataforma', privado.es_plataforma(), 'principal', a.dueno_id = privado.principal(),
    'gremio_descuento', coalesce((select g.gremio_descuento from public.agenda g where g.user_id = a.dueno_id), 0), 'ocultas', to_jsonb(a.ayudas_ocultas))
  from privado.acceso() a left join public.negocio n on n.user_id = a.dueno_id where a.id is not null $$;
notify pgrst, 'reload schema';


-- ===== empresa.sql =====
-- Datos de la empresa (logo, facturación, redes y pagos), cómo llega cada equipo y la orden en PDF para el cliente

alter table public.negocio
  add column if not exists logo text check (logo is null or (logo ~ '^data:image/(png|jpeg);base64,[A-Za-z0-9+/=]+$' and length(logo) <= 250000)),
  add column if not exists email text, add column if not exists web text, add column if not exists facebook text, add column if not exists tiktok text,
  add column if not exists condicion_iva text,
  add column if not exists link_sena text check (link_sena ~ '^https://[^\s"<>]+$'), add column if not exists link_pago text check (link_pago ~ '^https://[^\s"<>]+$');
alter table public.reparaciones add column if not exists estado_equipo text check (length(estado_equipo) <= 600);

-- Cómo llegó el equipo lo anota recepción; el técnico lo ve pero no lo cambia
create or replace function privado.cuidar_estado_equipo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.estado_equipo is distinct from old.estado_equipo and auth.uid() is not null and not privado.recepcion() and not privado.es_admin() then new.estado_equipo := old.estado_equipo; end if;
  return new;
end $$;
revoke execute on function privado.cuidar_estado_equipo() from public;
drop trigger if exists cuidar_estado_equipo on public.reparaciones;
create trigger cuidar_estado_equipo before update on public.reparaciones for each row execute function privado.cuidar_estado_equipo();

create or replace function public.taller_publico() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('slug', n.slug, 'nombre', coalesce(n.nombre,'Microfix'), 'modulos', n.modulos, 'telefono', n.telefono, 'instagram', n.instagram, 'principal', x.id = privado.principal(),
    'logo', n.logo, 'direccion', n.direccion, 'horario', n.horario, 'email', n.email, 'web', n.web, 'facebook', n.facebook, 'tiktok', n.tiktok, 'link_sena', n.link_sena)
  from (select privado.negocio_publico() id) x left join public.negocio n on n.user_id = x.id where x.id is not null $$;

-- Con el link personal: la misma orden que se imprime. El DNI y el celular van tapados. Los datos de pago, solo si ya está para retirar
create or replace function public.orden_cliente(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'orden', jsonb_build_object('codigo', r.codigo, 'nro_orden', r.nro_orden, 'fecha', r.fecha, 'cliente_nombre', r.cliente_nombre,
      'cliente_dni', case when length(regexp_replace(coalesce(r.cliente_dni,''),'\D','','g')) > 5 then '*****' || right(regexp_replace(r.cliente_dni,'\D','','g'),3) end,
      'cliente_tel', case when length(regexp_replace(coalesce(r.cliente_tel,''),'\D','','g')) > 7 then '*****' || right(regexp_replace(r.cliente_tel,'\D','','g'),4) end,
      'marca', r.marca, 'modelo', r.modelo, 'imei', r.imei, 'tipo', r.tipo, 'descripcion', r.descripcion, 'accesorios', r.accesorios, 'estado_equipo', r.estado_equipo, 'condiciones', r.condiciones,
      'precio_total', case when r.estado <> 'Diagnosticando' then r.precio_total end, 'sena', r.sena),
    'fotos', coalesce((select jsonb_agg(jsonb_build_object('cara', f.cara, 'marcas', f.marcas) order by f.created_at) from public.fotos f where f.reparacion_id = r.id and f.momento = 'ingreso'), '[]'),
    'negocio', (select jsonb_build_object('nombre', n.nombre, 'logo', n.logo, 'direccion', n.direccion, 'telefono', n.telefono, 'horario', n.horario, 'condiciones', n.condiciones, 'email', n.email, 'web', n.web, 'instagram', n.instagram,
      'facebook', n.facebook, 'tiktok', n.tiktok, 'titular_legal', n.titular_legal, 'cuit', n.cuit, 'condicion_iva', n.condicion_iva) from public.negocio n where n.user_id = r.user_id),
    'pago', case when r.estado in ('Listo para retirar','Cliente notificado') and not r.sin_reparacion and r.precio_total > s.pagado then jsonb_build_object('saldo', r.precio_total - s.pagado,
      'alias', (select a.alias_pago from public.agenda a where a.user_id = r.user_id), 'titular', (select a.titular from public.agenda a where a.user_id = r.user_id), 'link', (select n.link_pago from public.negocio n where n.user_id = r.user_id)) end)
  from public.reparaciones r cross join lateral (select coalesce(sum(case when c.tipo = 'Ingreso' then c.monto else -c.monto end), 0) pagado from public.cobros c where c.reparacion_id = r.id and c.anulado is null) s
  where length(p_codigo) = 32 and r.codigo = p_codigo $$;
revoke execute on function public.orden_cliente(text) from public;
grant execute on function public.orden_cliente(text) to anon, authenticated;
notify pgrst, 'reload schema';


-- ===== avisos.sql =====
-- Avisos con sonido, compras con seguimiento, proveedores y guardia que cobra primero. Va DESPUÉS de empresa.sql.
-- Para que los avisos lleguen con la app cerrada: publicar la función "avisar" y cargar su dirección, una sola vez:
--   insert into privado.ajustes values ('url_avisar','https://TU-PROYECTO.supabase.co/functions/v1/avisar') on conflict (clave) do update set valor = excluded.valor;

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


-- ===== express.sql =====
-- Servicio express, prioridades y avance del técnico. Va DESPUÉS de avisos.sql.

-- 1) Prioridad: una sola marca, con motivo y hora límite
alter table public.reparaciones add column if not exists urgente boolean not null default false, add column if not exists urgente_motivo text check (length(urgente_motivo) <= 120), add column if not exists urgente_hasta timestamptz,
  add column if not exists urgente_por text, add column if not exists recargo numeric not null default 0 check (recargo >= 0);
alter table public.compras add column if not exists urgente boolean not null default false, add column if not exists urgente_motivo text check (length(urgente_motivo) <= 120), add column if not exists urgente_hasta timestamptz;
create or replace function privado.cuidar_urgente() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not privado.recepcion() and not privado.es_admin() then
    if tg_op = 'UPDATE' then new.urgente := old.urgente; new.urgente_motivo := old.urgente_motivo; new.urgente_hasta := old.urgente_hasta; new.urgente_por := old.urgente_por; new.recargo := old.recargo;
    else new.urgente := false; new.recargo := 0; end if;
  end if;
  if not new.urgente then new.urgente_motivo := null; new.urgente_hasta := null; new.urgente_por := null;
  elsif tg_op = 'INSERT' or not old.urgente then new.urgente_por := coalesce(privado.mi_nombre(), 'Sistema');
  else new.urgente_por := old.urgente_por; end if;
  return new;
end $$;
drop trigger if exists cuidar_urgente on public.reparaciones;
create trigger cuidar_urgente before insert or update on public.reparaciones for each row execute function privado.cuidar_urgente();
-- El repuesto de un trabajo urgente también es urgente
create or replace function privado.compra_urgente() returns trigger language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones; t public.turnos;
begin
  if new.reparacion_id is not null then select * into r from public.reparaciones where id = new.reparacion_id; end if;
  if new.turno_id is not null then select * into t from public.turnos where id = new.turno_id; end if;
  if coalesce(r.urgente, false) then new.urgente := true; new.urgente_motivo := r.urgente_motivo; new.urgente_hasta := r.urgente_hasta;
  elsif coalesce(t.express, false) then new.urgente := true; new.urgente_motivo := 'Servicio express'; new.urgente_hasta := t.inicio; end if;
  return new;
end $$;
drop trigger if exists compra_urgente on public.compras;
create trigger compra_urgente before insert on public.compras for each row execute function privado.compra_urgente();
create or replace function privado.urgente_a_compras() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.urgente, new.urgente_hasta) is distinct from (old.urgente, old.urgente_hasta) then
    update public.compras set urgente = new.urgente, urgente_motivo = new.urgente_motivo, urgente_hasta = new.urgente_hasta where reparacion_id = new.id and estado in ('Pendiente','Pedido','No se consigue');
  end if;
  return null;
end $$;
drop trigger if exists urgente_a_compras on public.reparaciones;
create trigger urgente_a_compras after update on public.reparaciones for each row execute function privado.urgente_a_compras();
create or replace function public.pedir_prioridad(p_orden uuid, p_motivo text) returns void language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones;
begin
  select * into r from public.reparaciones where id = p_orden and user_id = privado.negocio() and operario_id = privado.mi_operario();
  if r.id is null then raise exception 'Esa orden no está asignada a vos.'; end if;
  perform privado.avisar_a(r.user_id, 'recepcion', 'tarea', privado.mi_nombre() || ' pide prioridad', r.nro_orden || ' · ' || coalesce(r.modelo,'') || ': ' || left(coalesce(nullif(trim(p_motivo),''),'sin motivo'),120), 'reps', 'prioridad-' || r.id || '-' || to_char(now(),'YYYYMMDD'));
end $$;
revoke execute on function public.pedir_prioridad(uuid, text) from public, anon; grant execute on function public.pedir_prioridad(uuid, text) to authenticated;

-- 2) Turno express: recargo, seña y cupo por día. Los datos de quién viene se completan después de pagar
alter table public.agenda add column if not exists express_activo boolean not null default false, add column if not exists express_pct numeric not null default 20 check (express_pct between 0 and 100), add column if not exists express_minimo numeric not null default 10000 check (express_minimo >= 0),
  add column if not exists express_sena_pct int not null default 50 check (express_sena_pct between 0 and 100), add column if not exists express_cupo int not null default 2 check (express_cupo between 0 and 50), add column if not exists sena_pct int not null default 0 check (sena_pct between 0 and 100),
  add column if not exists envio_desde text check (length(envio_desde) <= 80);
alter table public.turnos add column if not exists express boolean not null default false, add column if not exists express_costo numeric not null default 0, add column if not exists contacto text check (length(contacto) <= 120), add column if not exists datos_completos boolean not null default true,
  add column if not exists llegada text check (llegada in ('voy','llegue')), add column if not exists llegada_el timestamptz;
create or replace function privado.precio_en_turno() returns trigger language plpgsql security definer set search_path = '' as $$
declare l public.precios; d numeric; a public.agenda; nuevo boolean := tg_op = 'INSERT'; pct int;
begin
  if new.guardia or (not nuevo and (new.marca, new.modelo) is not distinct from (old.marca, old.modelo)) then return new; end if;
  l := privado.precio_de(new.user_id, new.tipo, new.marca, new.modelo);
  new.precio_inicial := coalesce(case when new.detalle like '%Calidad superior%' then l.precio_mejor end, l.precio, (select s.precio_inicial from public.servicios s where s.id = new.servicio_id));
  select * into a from public.agenda where user_id = new.user_id;
  select a.gremio_descuento into d from public.clientes c where c.id = new.cliente_id and c.user_id = new.user_id and c.tipo = 'gremio';
  if d > 0 then new.precio_inicial := round(new.precio_inicial * (1 - d / 100), -2); end if;
  if nuevo then new.express := coalesce(current_setting('microfix.express', true), '') = 'si' and coalesce(a.express_activo, false); end if;
  new.express_costo := case when new.express then greatest(round(coalesce(new.precio_inicial, 0) * a.express_pct / 100, -3), a.express_minimo) else 0 end;
  -- La seña no cambia una vez que el cliente ya la pagó
  if nuevo or new.estado = 'Reservado' then
    pct := case when new.express then a.express_sena_pct else a.sena_pct end;
    if pct > 0 and new.precio_inicial > 0 then new.sena := round((new.precio_inicial + new.express_costo) * pct / 100, -2);
    elsif new.express and pct > 0 then new.sena := greatest(new.sena, round(new.express_costo * pct / 100, -2)); end if;
    if nuevo and new.estado = 'A confirmar' and new.sena > 0 then new.estado := 'Reservado'; end if;
  end if;
  return new;
end $$;
create or replace function privado.express_libres(p_neg uuid, p_dia date) returns int language sql stable security definer set search_path = '' as $$
  select greatest(0, a.express_cupo - (select count(*)::int from public.turnos t where t.user_id = p_neg and t.express and (t.inicio at time zone 'America/Argentina/Buenos_Aires')::date = p_dia
    and (t.estado in ('A confirmar','Confirmado','Cumplido') or (t.estado = 'Reservado' and t.created_at > now() - make_interval(mins => a.minutos_espera))))) from public.agenda a where a.user_id = p_neg and a.express_activo $$;
create or replace function public.cupos_express() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(d::text, privado.express_libres(a.user_id, d)), '{}') from public.agenda a, lateral (select (now() at time zone 'America/Argentina/Buenos_Aires')::date + g d from generate_series(0, a.dias) g) x where a.user_id = privado.negocio_publico() and a.express_activo $$;

-- Mismo reparto por área que usa el panel (src/config/areas.js)
create or replace function privado.area_tipo(p_neg uuid, p_tipo text) returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select t.area from public.tipos_propios t where t.user_id = p_neg and lower(t.nombre) = lower(p_tipo)), case when p_tipo ~* 'vidrio|glass' then 'remanufactura' when p_tipo ~* 'pantalla|m[oó]dulo|display|bater[ií]a|conector|pin de carga|c[aá]mara|micr[oó]fono|auricular|parlante|tapa|bot[oó]n' then 'piezas'
    when p_tipo ~* 'placa|qu[ií]mic|mojad|datos|software|sistema|encend' then 'microelectronica' else 'recepcion' end) $$;
-- El técnico del área que está libre a esa hora y tiene menos trabajo
create or replace function privado.tecnico_para(p_neg uuid, p_tipo text, p_ini timestamptz, p_min int) returns uuid language sql stable security definer set search_path = '' as $$
  select o.id from public.operarios o where o.user_id = p_neg and o.area = privado.area_tipo(p_neg, p_tipo)
  order by exists (select 1 from public.turnos t where t.operario_id = o.id and t.estado = 'Confirmado' and not t.guardia and t.inicio < p_ini + make_interval(mins => p_min) and t.inicio + make_interval(mins => t.minutos) > p_ini),
    (coalesce(o.rol,'') = 'Asistente'), (select count(*) from public.reparaciones r where r.operario_id = o.id and r.estado in ('Ingresado','Diagnosticando','Presupuestado','En reparación')), o.nombre limit 1 $$;

create or replace function public.pedir_turno(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_neg uuid := privado.negocio_publico(); v_modo text := coalesce(p->>'envio',''); v_dir text := left(trim(coalesce(p->>'direccion','')),200); v_exp boolean := (p->>'express') is not distinct from 'true'; s public.servicios; r record; v_rd timestamptz; v_rh timestamptz; v_ini timestamptz; v_ent jsonb; e jsonb; v jsonb; v_coordinar boolean;
begin
  if v_modo not in ('','ambos','retiro','entrega') or (v_modo <> '' and not exists (select 1 from public.agenda where user_id = v_neg and retiro_km > 0)) then return jsonb_build_object('error','Por ahora no hacemos envíos.'); end if;
  if v_dir <> '' and length(v_dir) < 8 then return jsonb_build_object('error','Escribí la dirección completa.'); end if;
  perform pg_advisory_xact_lock(hashtext('turnos'));
  begin
    select * into s from public.servicios where id = (p->>'servicio')::uuid and user_id = v_neg;
    if v_modo in ('ambos','retiro') then
      select * into r from public.retiros_envio(s.id, p->>'marca', p->>'modelo') x where x.desde = (p->>'retira_desde')::timestamptz;
      if not found then return jsonb_build_object('error','Esa franja de retiro se completó. Elegí otra.'); end if;
      v_ini := r.inicio; v_ent := r.entregas; v_rd := r.desde; v_rh := r.hasta;
    else
      v_ini := (p->>'inicio')::timestamptz;
      if v_modo = 'entrega' then v_ent := public.entregas_envio(v_ini + make_interval(mins => privado.minutos_de(s, p->>'marca', p->>'modelo'))); end if;
    end if;
    -- Placa y equipos mojados no tienen un tiempo fijo: la entrega se coordina después
    v_coordinar := s.tipo in ('Placa / Componentes','Limpieza química');
    if v_modo in ('ambos','entrega') and not v_coordinar then
      select x into e from jsonb_array_elements(v_ent) x where (x->>'desde')::timestamptz = (p->>'entrega_desde')::timestamptz;
      if e is null then return jsonb_build_object('error','Esa franja de entrega se completó. Elegí otra.'); end if;
    end if;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then return jsonb_build_object('error','Elegí el horario de nuevo.'); end;
  if v_exp and coalesce(privado.express_libres(v_neg, (v_ini at time zone 'America/Argentina/Buenos_Aires')::date), 0) < 1 then return jsonb_build_object('error','Se completaron los lugares express de ese día. Elegí otro día o seguí con el servicio normal.'); end if;
  perform set_config('microfix.express', case when v_exp then 'si' else '' end, true);
  v := public.reservar_turno(p || jsonb_build_object('inicio', v_ini));
  perform set_config('microfix.express', '', true);
  if v ? 'codigo' then
    update public.turnos t set datos_completos = false, operario_id = privado.tecnico_para(t.user_id, t.tipo, t.inicio, t.minutos),
      retiro = case when v_modo <> '' then case v_modo when 'ambos' then 'Retirar y entregar: ' when 'retiro' then 'Retirar: ' else 'Entregar: ' end || coalesce(nullif(v_dir,''), 'dirección a confirmar') end,
      retira_desde = v_rd, retira_hasta = v_rh,
      entrega_desde = (e->>'desde')::timestamptz, entrega_hasta = (e->>'hasta')::timestamptz where t.codigo = v->>'codigo';
  end if;
  return v;
exception when undefined_column or object_not_in_prerequisite_state then return jsonb_build_object('error','Elegí el horario de nuevo.');
end $$;
create or replace function public.opciones_turno() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', coalesce(n.nombre,'Microfix'), 'direccion', n.direccion, 'telefono', n.telefono, 'horario', n.horario, 'solo_registrados', a.solo_registrados, 'retiro_km', a.retiro_km, 'envio_desde', a.envio_desde, 'minutos_espera', a.minutos_espera, 'sena_pct', a.sena_pct,
    'express', case when a.express_activo then jsonb_build_object('pct', a.express_pct, 'minimo', a.express_minimo, 'sena_pct', a.express_sena_pct) end,
    'servicios', coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'nombre',s.nombre,'tipo',s.tipo,'precio_inicial',s.precio_inicial,'sena',s.sena,'condiciones',s.condiciones) order by s.orden, s.nombre)
      from public.servicios s where s.user_id = a.user_id and s.reservable and s.activo), '[]'))
  from public.agenda a left join public.negocio n on n.user_id = a.user_id where a.user_id = privado.negocio_publico() $$;
create or replace function public.ver_turno(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('servicio',t.servicio,'equipo',trim(concat_ws(' ',t.marca,t.modelo)),'inicio',t.inicio,'minutos',t.minutos,'sena',t.sena,'precio_inicial',t.precio_inicial,'condiciones',t.condiciones,'motivo',t.motivo,'retiro',t.retiro,'retiro_km',a.retiro_km,
    'retira_desde',t.retira_desde,'retira_hasta',t.retira_hasta,'entrega_desde',t.entrega_desde,'entrega_hasta',t.entrega_hasta,'mp',a.mp_activo,'pagado',t.mp_pagado is not null,
    'estado', case when t.estado = 'Reservado' and t.created_at < now() - make_interval(mins => a.minutos_espera) then 'Vencido' else t.estado end,
    'vence', t.created_at + make_interval(mins => a.minutos_espera), 'alias', case when t.estado = 'Reservado' then a.alias_pago end, 'titular', case when t.estado = 'Reservado' then a.titular end,
    'express', t.express, 'express_costo', t.express_costo, 'completo', t.datos_completos, 'contacto', t.contacto, 'llegada', t.llegada, 'cliente', split_part(trim(coalesce(t.cliente_nombre,'')), ' ', 1), 'envio_desde', a.envio_desde, 'horario', n.horario,
    'tecnico', case when t.estado = 'Confirmado' then (select split_part(o.nombre, ' ', 1) from public.operarios o where o.id = t.operario_id) end, 'nombre', coalesce(n.nombre,'Microfix'), 'direccion', n.direccion, 'telefono', n.telefono)
  from public.turnos t join public.agenda a on a.user_id = t.user_id left join public.negocio n on n.user_id = t.user_id where length(p_codigo) = 32 and t.codigo = p_codigo and not t.guardia $$;
create or replace function public.solicitar_registro(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_neg uuid := privado.negocio_publico(); n text := left(trim(coalesce(p->>'nombre','')),80); d text := regexp_replace(coalesce(p->>'dni',''),'\D','','g'); t text := regexp_replace(coalesce(p->>'telefono',''),'\D','','g');
  h json := nullif(current_setting('request.headers', true),'')::json; v_ip text := 'registro ' || coalesce(h->>'cf-connecting-ip', trim(split_part(h->>'x-forwarded-for', ',', -1)), '?');
begin
  delete from public.consultas_publicas where momento < now() - interval '1 day';
  if (select count(*) from public.consultas_publicas q where q.ip = v_ip and q.momento > now() - interval '1 hour') >= 4 or (select count(*) from public.registros where user_id = v_neg and estado = 'Pendiente') >= 200 then
    return jsonb_build_object('error','Hubo muchos pedidos. Escribinos por WhatsApp.'); end if;
  insert into public.consultas_publicas(ip) values (v_ip);
  if length(n) < 3 then return jsonb_build_object('error','Falta tu nombre y apellido.'); end if;
  if length(d) not between 7 and 8 or length(t) not between 10 and 13 then return jsonb_build_object('error','Revisá el DNI y el celular con código de área.'); end if;
  if length(p::text) > 3500 then return jsonb_build_object('error','El texto es muy largo.'); end if;
  perform set_config('microfix.quien', 'Cliente', true);
  insert into public.registros(user_id, nombre, dni, telefono, pedido, retiro)
  values (v_neg, n, d, t, jsonb_strip_nulls(jsonb_build_object('servicio',p->'servicio','marca',p->'marca','modelo',p->'modelo','detalle',p->'detalle','inicio',p->'inicio','envio',p->'envio','direccion',p->'direccion','express',p->'express','retira_desde',p->'retira_desde','entrega_desde',p->'entrega_desde','servicio_nombre',(select s.nombre from public.servicios s where s.user_id = v_neg and s.id::text = p->>'servicio'))), nullif(left(trim(p->>'retiro'),250),''))
  on conflict (user_id, dni) where estado = 'Pendiente' do update set nombre = excluded.nombre, telefono = excluded.telefono, pedido = excluded.pedido, retiro = excluded.retiro, created_at = now();
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.completar_datos(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare d text := left(trim(coalesce(p->>'direccion','')),200); c text := left(trim(coalesce(p->>'contacto','')),120); t public.turnos;
begin
  if length(coalesce(p->>'codigo','')) <> 32 then return jsonb_build_object('error','No encontramos este turno.'); end if;
  select * into t from public.turnos where codigo = p->>'codigo' and not guardia for update;
  if t.id is null or t.datos_completos or t.reparacion_id is not null or t.estado not in ('A confirmar','Confirmado') then return jsonb_build_object('error','Estos datos ya no se pueden cambiar desde acá. Escribinos.'); end if;
  if length(c) < 3 then return jsonb_build_object('error','Decinos quién viene o quién lo entrega.'); end if;
  if t.retiro is not null and length(d) < 8 then return jsonb_build_object('error','Escribí la dirección completa.'); end if;
  perform set_config('microfix.quien', 'Cliente', true);
  update public.turnos set contacto = c, datos_completos = true, retiro = case when t.retiro is not null then left(t.retiro, strpos(t.retiro, ':') + 1) || d end where id = t.id;
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.avisar_llegada(p_codigo text, p_que text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_que not in ('voy','llegue') or length(p_codigo) <> 32 then return false; end if;
  perform set_config('microfix.quien', 'Cliente', true);
  update public.turnos set llegada = p_que, llegada_el = now() where codigo = p_codigo and not guardia and estado = 'Confirmado' and reparacion_id is null and (llegada is null or (llegada = 'voy' and p_que = 'llegue')) and inicio between now() - interval '8 hours' and now() + interval '12 hours';
  return found;
end $$;
revoke execute on function public.cupos_express(), public.completar_datos(jsonb), public.avisar_llegada(text, text) from public;
grant execute on function public.cupos_express(), public.completar_datos(jsonb), public.avisar_llegada(text, text) to anon, authenticated;

alter table public.usos_ia add column if not exists uso text not null default 'foto';
-- 3) Avance del técnico: cronómetro por equipo y novedades
create table if not exists public.trabajos (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), reparacion_id uuid not null references public.reparaciones(id) on delete cascade, operario_id uuid not null references public.operarios(id) on delete cascade,
  inicio timestamptz not null default now(), fin timestamptz, estimado int not null default 60 check (estimado between 5 and 2880), ultima timestamptz not null default now(), pausa text, check (fin is null or fin >= inicio)
);
create unique index if not exists trabajos_uno on public.trabajos (operario_id) where fin is null;
create index if not exists trabajos_orden on public.trabajos (reparacion_id);
create table if not exists public.avances (
  id bigint generated always as identity primary key, user_id uuid not null references auth.users(id), reparacion_id uuid not null references public.reparaciones(id) on delete cascade, operario_id uuid, quien text,
  tipo text not null check (tipo in ('paso','bien','tiempo','trabado','nota')), texto text not null default '' check (length(texto) <= 500), created_at timestamptz not null default now()
);
create index if not exists avances_orden on public.avances (reparacion_id, id);
do $$ declare t text; begin foreach t in array array['trabajos','avances'] loop
  execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from anon, authenticated', t); execute format('grant select on public.%I to authenticated', t);
  execute format('drop policy if exists "ver" on public.%I', t);
  execute format('create policy "ver" on public.%I for select to authenticated using (user_id = (select privado.negocio()) and exists (select 1 from public.reparaciones r where r.id = reparacion_id))', t);
end loop; end $$;
create or replace function public.empezar_trabajo(p_orden uuid, p_estimado int) returns public.trabajos language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones; o uuid := privado.mi_operario(); t public.trabajos;
begin
  select * into r from public.reparaciones where id = p_orden and user_id = privado.negocio() and operario_id = o;
  if r.id is null then raise exception 'Esa orden no está asignada a vos.'; end if;
  if r.estado not in ('Ingresado','Diagnosticando','En reparación') then raise exception 'Este equipo no está para trabajar ahora.'; end if;
  select * into t from public.trabajos where operario_id = o and fin is null for update;
  if t.reparacion_id = r.id then return t; end if;
  update public.trabajos set fin = now(), pausa = 'Pasó a otro equipo' where id = t.id;
  insert into public.trabajos(user_id, reparacion_id, operario_id, estimado) values (r.user_id, r.id, o, least(2880, greatest(5, coalesce(p_estimado, 60)))) returning * into t;
  return t;
end $$;
create or replace function public.pausar_trabajo(p_motivo text) returns void language sql security definer set search_path = '' as $$ update public.trabajos set fin = now(), pausa = left(nullif(trim(p_motivo),''),120) where operario_id = privado.mi_operario() and user_id = privado.negocio() and fin is null $$;
create or replace function public.anotar_avance(p_orden uuid, p_tipo text, p_texto text, p_mas int default 0) returns void language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones; o uuid := privado.mi_operario(); x text := left(trim(coalesce(p_texto,'')),500);
begin
  select * into r from public.reparaciones where id = p_orden and user_id = privado.negocio() and operario_id = o;
  if r.id is null then raise exception 'Esa orden no está asignada a vos.'; end if;
  -- Volver a tocar un paso lo desmarca
  if p_tipo = 'paso' and exists (select 1 from public.avances where reparacion_id = r.id and tipo = 'paso' and texto = x) then delete from public.avances where reparacion_id = r.id and tipo = 'paso' and texto = x;
  else insert into public.avances(user_id, reparacion_id, operario_id, quien, tipo, texto) values (r.user_id, r.id, o, privado.mi_nombre(), p_tipo, x); end if;
  update public.trabajos set ultima = now(), estimado = least(2880, estimado + least(480, greatest(0, coalesce(p_mas,0)))) where operario_id = o and reparacion_id = r.id and fin is null;
  if p_tipo = 'trabado' then perform privado.avisar_a(r.user_id, 'general', 'tarea', privado.mi_nombre() || ' necesita ayuda', r.nro_orden || ' · ' || coalesce(r.modelo,'') || ': ' || x, 'dashboard', 'trabado-' || r.id || '-' || to_char(now(),'YYYYMMDDHH24')); end if;
end $$;
-- Cuánto tarda de verdad el taller en cada tipo de trabajo
create or replace function public.tiempos_reales() returns table (tipo text, minutos int, cantidad int) language sql stable security definer set search_path = '' as $$
  select x.tipo, round(avg(x.m))::int, count(*)::int from (select r.id, r.tipo, sum(extract(epoch from t.fin - t.inicio)) / 60 m from public.trabajos t join public.reparaciones r on r.id = t.reparacion_id
    where r.user_id = privado.negocio() and t.fin is not null and r.estado in ('Listo','Listo para retirar','Cliente notificado','Entregado') and not r.sin_reparacion and t.inicio > now() - interval '180 days' group by 1, 2) x where x.m >= 3 group by 1 having count(*) >= 3 $$;
revoke execute on function public.empezar_trabajo(uuid, int), public.pausar_trabajo(text), public.anotar_avance(uuid, text, text, int), public.tiempos_reales() from public, anon;
grant execute on function public.empezar_trabajo(uuid, int), public.pausar_trabajo(text), public.anotar_avance(uuid, text, text, int), public.tiempos_reales() to authenticated;
-- Al terminar, cambiar de técnico o quedar en espera, el cronómetro se detiene
create or replace function privado.cortar_trabajo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.operario_id is distinct from old.operario_id or (new.estado is distinct from old.estado and new.estado not in ('Ingresado','Diagnosticando','En reparación')) then
    update public.trabajos set fin = now(), pausa = new.estado where reparacion_id = new.id and fin is null; end if;
  return null;
end $$;
drop trigger if exists cortar_trabajo on public.reparaciones;
create trigger cortar_trabajo after update on public.reparaciones for each row execute function privado.cortar_trabajo();
create or replace function privado.recordar_trabajos() returns void language plpgsql security definer set search_path = '' as $$
declare t record;
begin
  -- Si se olvidó de pausar, no cuenta la noche como trabajo
  update public.trabajos set fin = least(now(), ultima + interval '30 minutes'), pausa = 'Se pausó solo: 3 horas sin novedades' where fin is null and ultima < now() - interval '3 hours';
  for t in select x.*, r.nro_orden, r.modelo, coalesce((select sum(extract(epoch from y.fin - y.inicio)) from public.trabajos y where y.reparacion_id = x.reparacion_id and y.fin is not null), 0) / 60 + extract(epoch from now() - x.inicio) / 60 total
    from public.trabajos x join public.reparaciones r on r.id = x.reparacion_id where x.fin is null loop
    if t.total >= t.estimado and t.ultima < now() - interval '10 minutes' then
      perform privado.avisar(t.user_id, privado.persona_de(t.user_id, t.operario_id), 'tarea', '¿Cómo vas con este equipo?', t.nro_orden || ' · ' || coalesce(t.modelo,'') || ': se cumplió el tiempo estimado', 'tareas', 'avance-' || t.id || '-' || t.estimado);
    end if;
  end loop;
end $$;

create or replace function privado.avisos_orden() returns trigger language plpgsql security definer set search_path = '' as $$
declare v text := new.nro_orden || ' · ' || trim(concat_ws(' ', new.marca, new.modelo)); tec uuid := privado.persona_de(new.user_id, new.operario_id); nueva boolean := tg_op = 'INSERT';
begin
  if new.operario_id is not null and new.estado in ('Ingresado','Diagnosticando','Presupuestado','En reparación') and (nueva or new.operario_id is distinct from old.operario_id) then
    perform privado.avisar(new.user_id, tec, case when new.urgente then 'urgente' else 'tarea' end, case when new.urgente then '🔥 Tarea urgente' else 'Tenés una tarea nueva' end, v || ' · ' || coalesce(new.tipo,''), 'tareas', 'orden-' || new.id || '-asignada-' || new.operario_id);
  end if;
  if nueva then return null; end if;
  if new.urgente and not old.urgente and new.operario_id is not distinct from old.operario_id then
    perform privado.avisar(new.user_id, tec, 'urgente', '🔥 Pasó a urgente', v || coalesce(' · ' || new.urgente_motivo, ''), 'tareas', 'orden-' || new.id || '-urgente-' || to_char(now(),'YYYYMMDDHH24MI'));
  end if;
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
create or replace function privado.avisos_turno() returns trigger language plpgsql security definer set search_path = '' as $$
declare nuevo boolean := tg_op = 'INSERT'; v text := trim(concat_ws(' ', new.marca, new.modelo)); cuando text := to_char(new.inicio at time zone 'America/Argentina/Buenos_Aires', 'DD/MM HH24:MI'); tec uuid;
begin
  if nuevo and (new.guardia or new.estado <> 'A confirmar') then return null; end if;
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
  if new.estado = 'A confirmar' and (nuevo or new.estado is distinct from old.estado) then
    perform privado.avisar_a(new.user_id, 'turnos', case when new.express or new.inicio < now() + interval '4 hours' then 'urgente' else 'tarea' end, case when new.express then '⚡ Turno express para confirmar' when new.inicio < now() + interval '4 hours' then '⚡ Servicio rápido: turno en el día' else 'Turno para confirmar' end, cuando || ' · ' || coalesce(new.servicio,'') || ' · ' || v, 'agenda', 'turno-' || new.id || '-confirmar');
  elsif not nuevo and new.estado is distinct from old.estado and new.estado = 'Confirmado' then
    tec := privado.persona_de(new.user_id, new.operario_id);
    perform privado.avisar(new.user_id, tec, case when new.express or new.inicio < now() + interval '4 hours' then 'urgente' else 'info' end, case when new.express then '⚡ Te asignaron un express' when new.inicio < now() + interval '4 hours' then '⚡ Servicio rápido en camino' else 'Te asignaron un turno' end, cuando || ' · ' || coalesce(new.servicio,'') || ' · ' || v, 'tareas', 'turno-' || new.id || '-asignado');
  end if;
  if not nuevo and new.datos_completos and not old.datos_completos then
    perform privado.avisar_a(new.user_id, 'turnos', case when new.express then 'tarea' else 'info' end, 'Ya sabemos quién viene: ' || coalesce(new.contacto, new.cliente_nombre, ''), cuando || ' · ' || v || coalesce(' · ' || new.retiro, ''), 'agenda', 'turno-' || new.id || '-datos');
  end if;
  if not nuevo and new.llegada is distinct from old.llegada and new.llegada is not null then
    perform privado.avisar_a(new.user_id, 'recepcion', case when new.llegada = 'llegue' then 'urgente' else 'tarea' end, case when new.llegada = 'llegue' then '👋 Llegó ' else '🚶 Está viniendo ' end || coalesce(new.contacto, new.cliente_nombre, 'un cliente'), v || ' · ' || coalesce(new.servicio,'') || case when new.express then ' · EXPRESS' else '' end, 'agenda', 'turno-' || new.id || '-' || new.llegada);
  end if;
  return null;
end $$;
drop trigger if exists zz_avisos on public.turnos;
create trigger zz_avisos after insert or update on public.turnos for each row execute function privado.avisos_turno();
create or replace function privado.avisos_compra() returns trigger language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones; v text := new.descripcion;
begin
  if tg_op = 'INSERT' then
    if new.estado = 'Pendiente' then perform privado.avisar_a(new.user_id, 'compras', case when new.urgente then 'urgente' else 'compra' end, case when new.urgente then '🔥 Compra urgente' else 'Falta comprar un repuesto' end, v, 'compras', 'compra-' || new.id || '-nueva'); end if;
    return null;
  end if;
  if new.urgente and not old.urgente and new.estado in ('Pendiente','No se consigue') then perform privado.avisar_a(new.user_id, 'compras', 'urgente', '🔥 Compra urgente', v, 'compras', 'compra-' || new.id || '-urgente'); end if;
  if new.estado is not distinct from old.estado or new.reparacion_id is null or new.estado not in ('Recibido','No se consigue','Cancelada') then return null; end if;
  select * into r from public.reparaciones where id = new.reparacion_id;
  perform privado.avisar(new.user_id, privado.persona_de(new.user_id, r.operario_id), case when new.estado = 'Recibido' then 'tarea' else 'info' end,
    case new.estado when 'Recibido' then 'Llegó tu repuesto' when 'Cancelada' then 'No se compra el repuesto' else 'El repuesto no se consigue por ahora' end, v || ' · ' || r.nro_orden, 'tareas', 'compra-' || new.id || '-' || new.estado || '-' || new.intentos);
  if new.estado = 'Cancelada' then perform privado.avisar_a(new.user_id, 'recepcion', 'tarea', 'Avisale al cliente: no se consigue el repuesto', r.nro_orden || ' · ' || v, 'reps', 'compra-' || new.id || '-cancelada'); end if;
  return null;
end $$;
revoke execute on function privado.cuidar_urgente(), privado.compra_urgente(), privado.urgente_a_compras(), privado.express_libres(uuid, date), privado.area_tipo(uuid, text), privado.tecnico_para(uuid, text, timestamptz, int), privado.cortar_trabajo(), privado.recordar_trabajos() from public;
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('trabajos-taller', '*/5 * * * *', 'select privado.recordar_trabajos()'); end if; end $$;
-- Microfix: express activo y referencia para los envíos
update public.agenda set express_activo = true, envio_desde = coalesce(envio_desde, 'la estación Ezpeleta'), sena_pct = case when sena_pct = 0 then 30 else sena_pct end where user_id = privado.principal() and envio_desde is null;
notify pgrst, 'reload schema';


-- ===== traslados.sql =====
-- Traslados con mensajero y fotos, y Pepe (ayuda del taller). Va DESPUÉS de express.sql.

-- 1) Rol y permiso de mensajero: ve solo los traslados, no las órdenes ni los clientes
alter table public.equipo drop constraint if exists equipo_rol_check;
alter table public.equipo add constraint equipo_rol_check check (rol in ('tecnico','asistente','stock','administrador','gerente','mensajero'));
alter table public.equipo drop constraint if exists equipo_permisos_check;
alter table public.equipo add constraint equipo_permisos_check check (permisos <@ array['recepcion','turnos','compras','stock','caja','general','finanzas','administrar','envios']);
create or replace function privado.permisos_rol(p_rol text) returns text[] language sql immutable set search_path = '' as $$
  select case when p_rol in ('gerente','administrador') then array['recepcion','turnos','compras','stock','caja','general','finanzas','administrar','envios']
    when p_rol = 'asistente' then array['recepcion','turnos','compras','caja','envios'] when p_rol = 'stock' then array['compras','stock'] when p_rol = 'mensajero' then array['envios'] else array[]::text[] end $$;

-- 2) Traslados. Los de un teléfono existen solo si el cliente eligió retiro o entrega
alter table public.reparaciones add column if not exists en_traslado boolean not null default false;
alter table public.proveedores add column if not exists direccion text check (length(direccion) <= 200);
alter table public.fotos add column if not exists deposito text not null default 'equipos' check (deposito in ('equipos','viajes'));
alter table public.fotos drop constraint if exists fotos_momento_check;
alter table public.fotos add constraint fotos_momento_check check (momento in ('ingreso','diagnostico','final','traslado','entrega'));
create table if not exists public.viajes (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), turno_id uuid references public.turnos(id) on delete cascade, reparacion_id uuid references public.reparaciones(id) on delete cascade, compra_id uuid references public.compras(id) on delete cascade,
  tipo text not null check (tipo in ('retiro','entrega','compra')), estado text not null default 'Pendiente' check (estado in ('Pendiente','En camino','Por aceptar','Aceptado','Objetado','Cerrado','Cancelado')),
  mensajero uuid, mensajero_nombre text, equipo text, nro_orden text, direccion text, contacto text, telefono text, desde timestamptz, hasta timestamptz, prioridad boolean not null default false, cobrar numeric not null default 0, nota text check (length(nota) <= 300),
  fachada text, frente text, dorso text, salio_el timestamptz, confirmado_el timestamptz, respuesta_el timestamptz, respuesta_nota text, recibido_el timestamptz, created_at timestamptz not null default now(),
  check ((tipo = 'compra' and compra_id is not null) or (tipo <> 'compra' and turno_id is not null))
);
create unique index if not exists viajes_turno on public.viajes (turno_id, tipo) where turno_id is not null and estado <> 'Cancelado';
create unique index if not exists viajes_compra on public.viajes (compra_id) where compra_id is not null and estado <> 'Cancelado';
create index if not exists viajes_orden on public.viajes (reparacion_id);
create index if not exists viajes_lista on public.viajes (user_id, estado);
alter table public.viajes enable row level security;
revoke all on public.viajes from anon, authenticated;
grant select on public.viajes to authenticated;
drop policy if exists "ver" on public.viajes;
create policy "ver" on public.viajes for select to authenticated using (user_id = (select privado.negocio()) and ((select privado.ve_turnos()) or (select privado.recepcion()) or mensajero = (select auth.uid()) or (mensajero is null and (select privado.puede('envios'))) or (tipo = 'compra' and (select privado.gestiona_compras()))));
create or replace function privado.viaje_mio(p_id text, p_abierto boolean) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.viajes v where v.id::text = p_id and v.user_id = privado.negocio() and (not p_abierto or v.estado in ('Pendiente','En camino'))
    and (privado.ve_turnos() or privado.recepcion() or v.mensajero = auth.uid() or (v.mensajero is null and privado.puede('envios')))) $$;
grant execute on function privado.viaje_mio(text, boolean) to authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('viajes','viajes',false,3145728,array['image/jpeg']) on conflict (id) do nothing;
drop policy if exists "viajes subir" on storage.objects; drop policy if exists "viajes ver" on storage.objects;
create policy "viajes subir" on storage.objects for insert to authenticated with check (bucket_id = 'viajes' and privado.viaje_mio((storage.foldername(name))[1], true));
create policy "viajes ver" on storage.objects for select to authenticated using (bucket_id = 'viajes' and (privado.viaje_mio((storage.foldername(name))[1], false) or exists (select 1 from public.fotos f where f.deposito = 'viajes' and f.ruta = name)));
alter policy "crear" on public.fotos with check (user_id = (select privado.negocio()) and deposito = 'equipos' and momento in ('ingreso','diagnostico','final') and exists (select 1 from public.reparaciones r where r.id = reparacion_id) and (momento <> 'ingreso' or (select privado.recepcion())));

create or replace function privado.viaje_de_turno() returns trigger language plpgsql security definer set search_path = '' as $$
declare d text := case when new.retiro is not null then substr(new.retiro, strpos(new.retiro, ':') + 2) end;
begin
  if new.retiro like 'Retirar%' and new.estado = 'Confirmado' and new.reparacion_id is null then
    insert into public.viajes(user_id, turno_id, tipo, mensajero, mensajero_nombre, equipo, direccion, contacto, telefono, desde, hasta, prioridad)
      select new.user_id, new.id, 'retiro', g.p, (select coalesce(nullif(e.nombre,''), e.email) from public.equipo e where e.user_id = g.p), trim(concat_ws(' ', new.marca, new.modelo)), d, coalesce(new.contacto, new.cliente_nombre), new.cliente_tel, coalesce(new.retira_desde, now()), new.retira_hasta, new.guardia or new.express
      from (select case when new.guardia then privado.de_guardia(new.user_id) end p) g
      on conflict (turno_id, tipo) where turno_id is not null and estado <> 'Cancelado' do update set direccion = excluded.direccion, contacto = excluded.contacto, telefono = excluded.telefono, equipo = excluded.equipo, desde = case when new.guardia then viajes.desde else excluded.desde end, hasta = excluded.hasta
      where viajes.estado in ('Pendiente','En camino');
  elsif new.estado in ('Rechazado','Cancelado','No vino') then
    update public.viajes set estado = 'Cancelado' where turno_id = new.id and estado in ('Pendiente','En camino');
  elsif new.reparacion_id is not null then
    update public.viajes set estado = 'Cerrado', reparacion_id = new.reparacion_id, nota = 'Se ingresó a mano en el local' where turno_id = new.id and tipo = 'retiro' and estado in ('Pendiente','En camino');
  end if;
  return null;
end $$;
drop trigger if exists viaje_de_turno on public.turnos;
create trigger viaje_de_turno after insert or update on public.turnos for each row execute function privado.viaje_de_turno();
create or replace function privado.viaje_de_orden() returns trigger language plpgsql security definer set search_path = '' as $$
declare t public.turnos;
begin
  if new.estado is not distinct from old.estado then return null; end if;
  if new.estado = 'Listo para retirar' then
    select * into t from public.turnos where reparacion_id = new.id and retiro ~* '^(retirar y )?entregar: ' order by created_at desc limit 1;
    if t.id is not null then
      insert into public.viajes(user_id, turno_id, reparacion_id, tipo, equipo, nro_orden, direccion, contacto, telefono, desde, hasta, prioridad, cobrar)
        values (new.user_id, t.id, new.id, 'entrega', trim(concat_ws(' ', new.marca, new.modelo)), new.nro_orden, substr(t.retiro, strpos(t.retiro, ':') + 2), coalesce(t.contacto, new.cliente_nombre), new.cliente_tel, greatest(t.entrega_desde, now()), greatest(t.entrega_hasta, now()), new.urgente,
          greatest(0, coalesce(new.precio_total,0) - coalesce((select sum(case when c.tipo = 'Ingreso' then c.monto else -c.monto end) from public.cobros c where c.reparacion_id = new.id and c.anulado is null), 0)))
        on conflict (turno_id, tipo) where turno_id is not null and estado <> 'Cancelado' do nothing;
    end if;
  elsif new.estado = 'Entregado' then update public.viajes set estado = 'Cerrado', nota = coalesce(nota, 'Se entregó en el local') where reparacion_id = new.id and tipo = 'entrega' and estado in ('Pendiente','En camino'); end if;
  return null;
end $$;
drop trigger if exists viaje_de_orden on public.reparaciones;
create trigger viaje_de_orden after update on public.reparaciones for each row execute function privado.viaje_de_orden();

create or replace function public.mensajeros() returns table (id uuid, nombre text) language sql stable security definer set search_path = '' as $$
  select e.user_id, coalesce(nullif(e.nombre,''), e.email) from public.equipo e where e.dueno_id = privado.negocio() and e.activo and e.user_id is not null and (privado.ve_turnos() or privado.recepcion() or privado.gestiona_compras() or e.user_id = auth.uid())
    and (e.rol = 'gerente' or 'envios' = any(coalesce(e.permisos, privado.permisos_rol(e.rol)))) order by (e.rol = 'mensajero') desc, 2 $$;
create or replace function public.asignar_viaje(p_viaje uuid, p_persona uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (privado.ve_turnos() or privado.recepcion()) then raise exception 'Los traslados los asigna recepción.'; end if;
  if p_persona is not null and not exists (select 1 from public.mensajeros() m where m.id = p_persona) then raise exception 'Esa persona no hace envíos.'; end if;
  update public.viajes set mensajero = p_persona, mensajero_nombre = (select m.nombre from public.mensajeros() m where m.id = p_persona) where id = p_viaje and user_id = privado.negocio() and estado in ('Pendiente','En camino');
  if not found then raise exception 'Este traslado ya se hizo.'; end if;
end $$;
create or replace function public.viaje_compra(p_compra uuid, p_direccion text, p_persona uuid) returns void language plpgsql security definer set search_path = '' as $$
declare c public.compras;
begin
  if not privado.gestiona_compras() then raise exception 'Tu usuario no maneja compras.'; end if;
  select * into c from public.compras where id = p_compra and user_id = privado.negocio() and estado in ('Pendiente','Pedido','No se consigue');
  if c.id is null then raise exception 'Esta compra ya está cerrada.'; end if;
  if length(trim(coalesce(p_direccion,''))) < 6 then raise exception 'Falta la dirección del proveedor.'; end if;
  if p_persona is not null and not exists (select 1 from public.equipo e where e.user_id = p_persona and e.dueno_id = c.user_id and e.activo) then raise exception 'Esa persona no hace envíos.'; end if;
  insert into public.viajes(user_id, compra_id, tipo, mensajero, mensajero_nombre, equipo, direccion, contacto, telefono, desde, prioridad)
    values (c.user_id, c.id, 'compra', p_persona, (select coalesce(nullif(e.nombre,''), e.email) from public.equipo e where e.user_id = p_persona), c.descripcion, left(trim(p_direccion),200), c.proveedor, (select p.telefono from public.proveedores p where p.user_id = c.user_id and lower(p.nombre) = lower(c.proveedor)), coalesce(c.llega_el::timestamptz, now()), c.urgente)
    on conflict (compra_id) where compra_id is not null and estado <> 'Cancelado' do update set mensajero = excluded.mensajero, mensajero_nombre = excluded.mensajero_nombre, direccion = excluded.direccion where viajes.estado in ('Pendiente','En camino');
end $$;
create or replace function public.salir_viaje(p_viaje uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not privado.viaje_mio(p_viaje::text, true) then raise exception 'Este traslado no está disponible.'; end if;
  update public.viajes set estado = 'En camino', salio_el = coalesce(salio_el, now()), mensajero = coalesce(mensajero, auth.uid()), mensajero_nombre = coalesce(mensajero_nombre, privado.mi_nombre()) where id = p_viaje;
end $$;
-- Con las fotos subidas se confirma. En un retiro nace la orden, con esas fotos como estado de ingreso
create or replace function public.confirmar_viaje(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v public.viajes; t public.turnos; r public.reparaciones; k text; x text; n int; v_neg uuid := privado.negocio();
begin
  if not privado.viaje_mio(p->>'id', true) then raise exception 'Este traslado no está disponible.'; end if;
  select * into v from public.viajes where id = (p->>'id')::uuid for update;
  foreach k in array case when v.tipo = 'compra' then array['fachada'] else array['fachada','frente','dorso'] end loop
    x := coalesce(p->>k,'');
    if x !~ ('^' || v.id || '/' || k || '-[0-9a-f-]{36}\.jpg$') or not exists (select 1 from storage.objects o where o.bucket_id = 'viajes' and o.name = x) then raise exception 'Falta la foto: %', case k when 'fachada' then 'frente del lugar' when 'frente' then 'frente del teléfono' else 'dorso del teléfono' end; end if;
  end loop;
  perform set_config('microfix.quien', 'Traslado', true);
  if v.tipo = 'retiro' then
    select * into t from public.turnos where id = v.turno_id for update;
    if t.estado <> 'Confirmado' or t.reparacion_id is not null then raise exception 'Este turno ya no está para retirar.'; end if;
    perform pg_advisory_xact_lock(hashtext('orden' || v_neg));
    select coalesce(max((regexp_match(nro_orden, '^ORD-(\d+)$'))[1]::int), 0) + 1 into n from public.reparaciones where user_id = v_neg;
    insert into public.reparaciones(user_id, nro_orden, cliente_id, cliente_nombre, cliente_dni, cliente_tel, marca, modelo, tipo, descripcion, estado, fecha, area, operario_id, precio_mo, recargo, precio_total, sena, condiciones, notas, urgente, urgente_motivo, urgente_hasta, en_traslado)
      values (v_neg, 'ORD-' || lpad(n::text, 4, '0'), t.cliente_id, t.cliente_nombre, t.cliente_dni, t.cliente_tel, t.marca, t.modelo, t.tipo, coalesce(t.detalle,''), 'Ingresado', (now() at time zone 'America/Argentina/Buenos_Aires')::date, privado.area_tipo(v_neg, t.tipo), t.operario_id,
        coalesce(t.precio_inicial,0), t.express_costo, coalesce(t.precio_inicial,0) + t.express_costo, case when t.comprobante is not null or t.mp_pagado is not null then coalesce(t.sena,0) else 0 end, t.condiciones,
        case when t.retiro ~* 'entregar: ' then '🛵 Entregar a domicilio: ' || v.direccion else '' end, t.express or t.guardia, case when t.guardia then 'Guardia 24 h' when t.express then 'Pagó el servicio express' end, case when t.guardia then now() + interval '24 hours' when t.express then coalesce(t.entrega_desde, t.inicio + make_interval(mins => t.minutos)) end, true) returning * into r;
    update public.viajes set estado = 'Por aceptar', reparacion_id = r.id, nro_orden = r.nro_orden where id = v.id;
    update public.turnos set reparacion_id = r.id, estado = 'Cumplido' where id = t.id;
  else select * into r from public.reparaciones where id = v.reparacion_id; end if;
  update public.viajes set estado = case when v.tipo = 'compra' then 'Cerrado' else 'Por aceptar' end, fachada = p->>'fachada', frente = p->>'frente', dorso = p->>'dorso', confirmado_el = now(), nota = left(nullif(trim(p->>'nota'),''),300), mensajero = coalesce(v.mensajero, auth.uid()), mensajero_nombre = coalesce(v.mensajero_nombre, privado.mi_nombre()) where id = v.id returning * into v;
  if v.tipo <> 'compra' then
    insert into public.fotos(user_id, reparacion_id, momento, ruta, cara, deposito) values (v_neg, r.id, case v.tipo when 'retiro' then 'ingreso' else 'entrega' end, v.frente, 'frente', 'viajes'), (v_neg, r.id, case v.tipo when 'retiro' then 'ingreso' else 'entrega' end, v.dorso, 'dorso', 'viajes'), (v_neg, r.id, case v.tipo when 'retiro' then 'traslado' else 'entrega' end, v.fachada, null, 'viajes');
  end if;
  -- El código de la orden no se le da al mensajero: las fotos las acepta el cliente, no quien las sacó
  return jsonb_build_object('nro_orden', r.nro_orden);
end $$;
create or replace function public.recibir_viaje(p_viaje uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v public.viajes;
begin
  if not privado.recepcion() then raise exception 'Los equipos los recibe recepción.'; end if;
  update public.viajes set recibido_el = now() where id = p_viaje and user_id = privado.negocio() and tipo = 'retiro' and confirmado_el is not null and recibido_el is null returning * into v;
  if v.id is null then raise exception 'Este equipo ya se recibió.'; end if;
  update public.reparaciones set en_traslado = false where id = v.reparacion_id;
end $$;
create or replace function public.cerrar_objecion(p_viaje uuid, p_nota text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not privado.recepcion() then raise exception 'Lo resuelve recepción.'; end if;
  if length(trim(coalesce(p_nota,''))) < 5 then raise exception 'Escribí cómo se resolvió.'; end if;
  update public.viajes set estado = 'Cerrado', nota = left(trim(p_nota),300) where id = p_viaje and user_id = privado.negocio() and estado in ('Objetado','Por aceptar');
end $$;
-- El cliente, desde su orden
create or replace function public.viajes_cliente(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'tipo', v.tipo, 'estado', v.estado, 'mensajero', split_part(coalesce(v.mensajero_nombre,''),' ',1), 'cuando', v.confirmado_el, 'cobrar', case when v.tipo = 'entrega' then v.cobrar else 0 end) order by v.created_at), '[]')
  from public.viajes v join public.reparaciones r on r.id = v.reparacion_id where length(p_codigo) = 32 and r.codigo = p_codigo and v.tipo <> 'compra' and (v.confirmado_el is not null or v.estado = 'En camino') $$;
create or replace function public.responder_viaje(p_codigo text, p_viaje uuid, p_ok boolean, p_nota text default null) returns boolean language plpgsql security definer set search_path = '' as $$
declare v public.viajes;
begin
  if length(coalesce(p_codigo,'')) <> 32 or (not p_ok and length(trim(coalesce(p_nota,''))) < 5) then return false; end if;
  perform set_config('microfix.quien', 'Cliente', true);
  update public.viajes x set estado = case when p_ok then 'Aceptado' else 'Objetado' end, respuesta_el = now(), respuesta_nota = left(nullif(trim(p_nota),''),300) from public.reparaciones r
    where x.id = p_viaje and r.id = x.reparacion_id and r.codigo = p_codigo and x.estado = 'Por aceptar' returning x.* into v;
  if v.id is null then return false; end if;
  if p_ok and v.tipo = 'entrega' then update public.reparaciones set estado = 'Entregado' where id = v.reparacion_id and estado in ('Listo para retirar','Cliente notificado'); end if;
  return true;
end $$;
create or replace function public.fotos_viaje(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('viaje', v.id, 'fachada', v.fachada, 'frente', v.frente, 'dorso', v.dorso)), '[]') from public.viajes v join public.reparaciones r on r.id = v.reparacion_id where length(p_codigo) = 32 and r.codigo = p_codigo and v.confirmado_el is not null $$;
revoke execute on function public.mensajeros(), public.asignar_viaje(uuid, uuid), public.viaje_compra(uuid, text, uuid), public.salir_viaje(uuid), public.confirmar_viaje(jsonb), public.recibir_viaje(uuid), public.cerrar_objecion(uuid, text), public.viajes_cliente(text), public.responder_viaje(text, uuid, boolean, text) from public, anon;
grant execute on function public.mensajeros(), public.asignar_viaje(uuid, uuid), public.viaje_compra(uuid, text, uuid), public.salir_viaje(uuid), public.confirmar_viaje(jsonb), public.recibir_viaje(uuid), public.cerrar_objecion(uuid, text) to authenticated;
grant execute on function public.viajes_cliente(text), public.responder_viaje(text, uuid, boolean, text) to anon, authenticated;
revoke execute on function public.fotos_viaje(text) from public, anon, authenticated; grant execute on function public.fotos_viaje(text) to service_role;

create or replace function privado.avisos_viaje() returns trigger language plpgsql security definer set search_path = '' as $$
declare v text := coalesce(new.nro_orden || ' · ', '') || coalesce(new.equipo,''); que text := case new.tipo when 'retiro' then 'Retirar' when 'entrega' then 'Entregar' else 'Buscar repuesto' end; nv text := case when new.prioridad then 'urgente' else 'tarea' end;
begin
  if new.estado in ('Pendiente','En camino') and (tg_op = 'INSERT' or new.mensajero is distinct from old.mensajero) then
    if new.mensajero is not null then perform privado.avisar(new.user_id, new.mensajero, nv, '🛵 ' || que || ': es para vos', v || coalesce(' · ' || new.direccion, ''), 'envios', 'viaje-' || new.id || '-' || new.mensajero);
    elsif tg_op = 'INSERT' then perform privado.avisar_a(new.user_id, 'envios', nv, '🛵 ' || que || ': falta mensajero', v || coalesce(' · ' || new.direccion, ''), 'envios', 'viaje-' || new.id); end if;
  end if;
  if tg_op = 'UPDATE' and new.estado is distinct from old.estado then
    if new.estado in ('Por aceptar','Cerrado') and new.confirmado_el is not null and old.confirmado_el is null then perform privado.avisar_a(new.user_id, case when new.tipo = 'compra' then 'compras' else 'recepcion' end, 'info', '🛵 ' || case new.tipo when 'retiro' then 'Equipo retirado: mandale las fotos al cliente' when 'entrega' then 'Equipo entregado: mandale las fotos al cliente' else 'Repuesto en camino al local' end, v, 'envios', 'viaje-' || new.id || '-hecho'); end if;
    if new.estado = 'Aceptado' then perform privado.avisar(new.user_id, new.mensajero, 'tarea', '✅ El cliente aceptó las fotos', v || ': traslado cerrado', 'envios', 'viaje-' || new.id || '-ok'); end if;
    if new.estado = 'Objetado' then
      perform privado.avisar_a(new.user_id, 'recepcion', 'urgente', '⚠️ El cliente no está de acuerdo con las fotos', v || ': ' || coalesce(new.respuesta_nota,''), 'envios', 'viaje-' || new.id || '-objeta');
      perform privado.avisar(new.user_id, new.mensajero, 'urgente', '⚠️ El cliente no está de acuerdo con las fotos', v || ': ' || coalesce(new.respuesta_nota,''), 'envios', 'viaje-' || new.id || '-objeta');
    end if;
  end if;
  return null;
end $$;
drop trigger if exists zz_avisos on public.viajes;
create trigger zz_avisos after insert or update on public.viajes for each row execute function privado.avisos_viaje();
drop trigger if exists registrar on public.viajes;
create trigger registrar after insert or update or delete on public.viajes for each row execute function privado.registrar();
create or replace function privado.avisos_orden() returns trigger language plpgsql security definer set search_path = '' as $$
declare v text := new.nro_orden || ' · ' || trim(concat_ws(' ', new.marca, new.modelo)); tec uuid := privado.persona_de(new.user_id, new.operario_id); nueva boolean := tg_op = 'INSERT';
begin
  if new.operario_id is not null and not new.en_traslado and new.estado in ('Ingresado','Diagnosticando','Presupuestado','En reparación') and (nueva or old.en_traslado or new.operario_id is distinct from old.operario_id) then
    perform privado.avisar(new.user_id, tec, case when new.urgente then 'urgente' else 'tarea' end, case when new.urgente then '🔥 Tarea urgente' else 'Tenés una tarea nueva' end, v || ' · ' || coalesce(new.tipo,''), 'tareas', 'orden-' || new.id || '-asignada-' || new.operario_id);
  end if;
  if nueva then return null; end if;
  if new.urgente and not old.urgente and new.operario_id is not distinct from old.operario_id then
    perform privado.avisar(new.user_id, tec, 'urgente', '🔥 Pasó a urgente', v || coalesce(' · ' || new.urgente_motivo, ''), 'tareas', 'orden-' || new.id || '-urgente-' || to_char(now(),'YYYYMMDDHH24MI'));
  end if;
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
create or replace function privado.cuidar_urgente() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and coalesce(current_setting('microfix.quien', true),'') <> 'Traslado' and not privado.recepcion() and not privado.es_admin() then
    if tg_op = 'UPDATE' then new.urgente := old.urgente; new.urgente_motivo := old.urgente_motivo; new.urgente_hasta := old.urgente_hasta; new.urgente_por := old.urgente_por; new.recargo := old.recargo;
    else new.urgente := false; new.recargo := 0; end if;
  end if;
  if not new.urgente then new.urgente_motivo := null; new.urgente_hasta := null; new.urgente_por := null;
  elsif tg_op = 'INSERT' or not old.urgente then new.urgente_por := coalesce(privado.mi_nombre(), 'Sistema');
  else new.urgente_por := old.urgente_por; end if;
  return new;
end $$;
create or replace function public.ver_turno(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('servicio',t.servicio,'equipo',trim(concat_ws(' ',t.marca,t.modelo)),'inicio',t.inicio,'minutos',t.minutos,'sena',t.sena,'precio_inicial',t.precio_inicial,'condiciones',t.condiciones,'motivo',t.motivo,'retiro',t.retiro,'retiro_km',a.retiro_km,
    'retira_desde',t.retira_desde,'retira_hasta',t.retira_hasta,'entrega_desde',t.entrega_desde,'entrega_hasta',t.entrega_hasta,'mp',a.mp_activo,'pagado',t.mp_pagado is not null,
    'estado', case when t.estado = 'Reservado' and t.created_at < now() - make_interval(mins => a.minutos_espera) then 'Vencido' else t.estado end,
    'vence', t.created_at + make_interval(mins => a.minutos_espera), 'alias', case when t.estado = 'Reservado' then a.alias_pago end, 'titular', case when t.estado = 'Reservado' then a.titular end,
    'express', t.express, 'express_costo', t.express_costo, 'completo', t.datos_completos, 'contacto', t.contacto, 'llegada', t.llegada, 'orden', (select r.codigo from public.reparaciones r where r.id = t.reparacion_id), 'traslado', (select jsonb_build_object('estado', v.estado, 'mensajero', split_part(v.mensajero_nombre,' ',1)) from public.viajes v where v.turno_id = t.id and v.tipo = 'retiro' and v.estado <> 'Cancelado' limit 1), 'cliente', split_part(trim(coalesce(t.cliente_nombre,'')), ' ', 1), 'envio_desde', a.envio_desde, 'horario', n.horario,
    'tecnico', case when t.estado = 'Confirmado' then (select split_part(o.nombre, ' ', 1) from public.operarios o where o.id = t.operario_id) end, 'nombre', coalesce(n.nombre,'Microfix'), 'direccion', n.direccion, 'telefono', n.telefono)
  from public.turnos t join public.agenda a on a.user_id = t.user_id left join public.negocio n on n.user_id = t.user_id where length(p_codigo) = 32 and t.codigo = p_codigo and not t.guardia $$;
create or replace function public.ver_guardia(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('estado', case when t.estado = 'Reservado' and t.created_at < now() - interval '24 hours' then 'Vencido' else t.estado end, 'precio', t.sena, 'equipo', trim(concat_ws(' ',t.marca,t.modelo)), 'direccion', t.retiro, 'nombre', t.cliente_nombre, 'motivo', t.motivo, 'condiciones', t.condiciones, 'pagado', t.mp_pagado is not null, 'viaje', case when t.viaje_desde is not null then jsonb_build_array(t.viaje_desde, t.viaje_hasta) end, 'demora', a.guardia_demora, 'completo', t.guardia_completa, 'orden', (select r.codigo from public.reparaciones r where r.id = t.reparacion_id),
    'alias', case when t.estado = 'Reservado' then a.alias_pago end, 'titular', case when t.estado = 'Reservado' then a.titular end, 'mp', a.mp_activo, 'contacto', n.telefono, 'numero', case when t.estado in ('A confirmar','Confirmado') then a.guardia_telefono end)
  from public.turnos t join public.agenda a on a.user_id = t.user_id left join public.negocio n on n.user_id = t.user_id where length(p_codigo) = 32 and t.codigo = p_codigo and t.guardia $$;
create or replace function public.pedir_turno(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_neg uuid := privado.negocio_publico(); v_modo text := coalesce(p->>'envio',''); v_dir text := left(trim(coalesce(p->>'direccion','')),200); v_exp boolean := (p->>'express') is not distinct from 'true'; s public.servicios; r record; v_rd timestamptz; v_rh timestamptz; v_ini timestamptz; v_ent jsonb; e jsonb; v jsonb; v_coordinar boolean;
begin
  if v_modo not in ('','ambos','retiro','entrega') or (v_modo <> '' and not exists (select 1 from public.agenda where user_id = v_neg and retiro_km > 0)) then return jsonb_build_object('error','Por ahora no hacemos envíos.'); end if;
  if v_dir <> '' and length(v_dir) < 8 then return jsonb_build_object('error','Escribí la dirección completa.'); end if;
  perform pg_advisory_xact_lock(hashtext('turnos'));
  begin
    select * into s from public.servicios where id = (p->>'servicio')::uuid and user_id = v_neg;
    if v_modo in ('ambos','retiro') then
      select * into r from public.retiros_envio(s.id, p->>'marca', p->>'modelo') x where x.desde = (p->>'retira_desde')::timestamptz;
      if not found then return jsonb_build_object('error','Esa franja de retiro se completó. Elegí otra.'); end if;
      v_ini := r.inicio; v_ent := r.entregas; v_rd := r.desde; v_rh := r.hasta;
    else
      v_ini := (p->>'inicio')::timestamptz;
      if v_modo = 'entrega' then v_ent := public.entregas_envio(v_ini + make_interval(mins => privado.minutos_de(s, p->>'marca', p->>'modelo'))); end if;
    end if;
    -- Placa y equipos mojados no tienen un tiempo fijo: la entrega se coordina después
    v_coordinar := s.tipo in ('Placa / Componentes','Limpieza química');
    if v_modo in ('ambos','entrega') and not v_coordinar then
      select x into e from jsonb_array_elements(v_ent) x where (x->>'desde')::timestamptz = (p->>'entrega_desde')::timestamptz;
      if e is null then return jsonb_build_object('error','Esa franja de entrega se completó. Elegí otra.'); end if;
    end if;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then return jsonb_build_object('error','Elegí el horario de nuevo.'); end;
  if v_exp and coalesce(privado.express_libres(v_neg, (v_ini at time zone 'America/Argentina/Buenos_Aires')::date), 0) < 1 then return jsonb_build_object('error','Se completaron los lugares express de ese día. Elegí otro día o seguí con el servicio normal.'); end if;
  perform set_config('microfix.express', case when v_exp then 'si' else '' end, true);
  v := public.reservar_turno(p || jsonb_build_object('inicio', v_ini));
  perform set_config('microfix.express', '', true);
  if v ? 'codigo' then
    update public.turnos t set datos_completos = false, operario_id = privado.tecnico_para(t.user_id, t.tipo, t.inicio, t.minutos),
      retiro = case when v_modo <> '' then case v_modo when 'ambos' then 'Retirar y entregar: ' when 'retiro' then 'Retirar: ' else 'Entregar: ' end || coalesce(nullif(v_dir,''), 'dirección a confirmar') end,
      condiciones = case when v_modo <> '' then concat_ws(E'\n', nullif(t.condiciones,''), '• FOTOS DEL TRASLADO: el mensajero le saca 2 fotos a tu teléfono, frente y dorso, y una al frente del lugar. Las ves en tu orden y las aceptás para cerrar el traslado.') else t.condiciones end, retira_desde = v_rd, retira_hasta = v_rh,
      entrega_desde = (e->>'desde')::timestamptz, entrega_hasta = (e->>'hasta')::timestamptz where t.codigo = v->>'codigo';
  end if;
  return v;
exception when undefined_column or object_not_in_prerequisite_state then return jsonb_build_object('error','Elegí el horario de nuevo.');
end $$;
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
    a.guardia_condiciones || E'\n• FOTOS DEL TRASLADO: el mensajero le saca 2 fotos a tu teléfono, frente y dorso, y una al frente del lugar. Las ves en tu orden y las aceptás para cerrar el traslado.' || E'\n• TIEMPOS: retiro estimado entre ' || v[1] || ' y ' || v[2] || ' minutos después de confirmar el pago, según el tránsito.' || coalesce(' ' || nullif(a.guardia_demora,'') || '.', ''),
    'Retirar: ' || case when d <> '' then d || ', ' else '' end || z.localidad || case when z.partido = 'CABA' then ', CABA' else ', Buenos Aires' end, v[1], v[2], d <> '') returning codigo into v_cod;
  return jsonb_build_object('codigo', v_cod);
end $$;

-- 3) Pepe: lo que pregunta y aporta el equipo. Se publica recién cuando lo acepta quien administra
create or replace function privado.modera() returns boolean language sql stable security definer set search_path = '' as $$ select privado.es_gerente() or privado.puede('administrar') $$;
create table if not exists public.consultas (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), autor uuid not null, autor_nombre text not null, tipo text not null check (tipo in ('pregunta','solucion','termino')),
  titulo text not null check (length(titulo) between 2 and 160), detalle text not null default '' check (length(detalle) <= 1500), respuesta text check (length(respuesta) <= 2000),
  seccion text check (seccion in ('tareas','ingreso','agenda','envios','guardia','dashboard','reps','compras','caja','clients','ops','stock','finanzas','versiones','empresa','config','equipo','cuenta','guia')), puesto text check (puesto in ('administrador','asistente','tecnico','mensajero')),
  estado text not null default 'Pendiente' check (estado in ('Pendiente','Publicada','Descartada')), motivo text check (length(motivo) <= 300), revisada_por text, revisada_el timestamptz, sirvio uuid[] not null default '{}', created_at timestamptz not null default now()
);
create index if not exists consultas_lista on public.consultas (user_id, estado, created_at desc);
alter table public.consultas enable row level security;
revoke all on public.consultas from anon, authenticated;
grant select on public.consultas to authenticated;
drop policy if exists "ver" on public.consultas;
create policy "ver" on public.consultas for select to authenticated using (user_id = (select privado.negocio()) and (estado = 'Publicada' or autor = (select auth.uid()) or (select privado.modera())));
create or replace function public.enviar_consulta(p jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare v public.consultas; a public.equipo := privado.acceso(); r text := nullif(left(trim(coalesce(p->>'respuesta','')),2000),''); directo boolean;
begin
  if a.id is null then raise exception 'No tenés acceso.'; end if;
  if (select count(*) from public.consultas where autor = auth.uid() and created_at > now() - interval '1 hour') >= 20 then raise exception 'Mandaste muchas seguidas. Esperá un rato.'; end if;
  if p->>'tipo' <> 'pregunta' and r is null then raise exception 'Falta la respuesta.'; end if;
  directo := privado.modera() and r is not null;
  insert into public.consultas(user_id, autor, autor_nombre, tipo, titulo, detalle, respuesta, seccion, puesto, estado, revisada_por, revisada_el)
    values (a.dueno_id, auth.uid(), privado.mi_nombre(), p->>'tipo', left(trim(p->>'titulo'),160), left(trim(coalesce(p->>'detalle','')),1500), r, nullif(p->>'seccion',''), nullif(p->>'puesto',''), case when directo then 'Publicada' else 'Pendiente' end, case when directo then privado.mi_nombre() end, case when directo then now() end) returning * into v;
  if not directo then perform privado.avisar_a(a.dueno_id, 'administrar', 'tarea', case when r is null then '🙋 ' || privado.mi_nombre() || ' le preguntó a Pepe' else '💡 ' || privado.mi_nombre() || ' le enseñó algo a Pepe' end, v.titulo || ': revisalo para publicarlo', 'ayuda', 'consulta-' || v.id); end if;
  return v.estado;
end $$;
create or replace function public.revisar_consulta(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v public.consultas; ok boolean := (p->>'publicar') = 'true'; r text := nullif(left(trim(coalesce(p->>'respuesta','')),2000),'');
begin
  if not privado.modera() then raise exception 'Lo acepta el gerente o quien administra.'; end if;
  if ok and (r is null or nullif(p->>'seccion','') is null) then raise exception 'Para publicar faltan la respuesta y la sección.'; end if;
  update public.consultas set estado = case when ok then 'Publicada' else 'Descartada' end, titulo = case when ok then left(trim(p->>'titulo'),160) else titulo end, respuesta = case when ok then r else respuesta end, seccion = case when ok then p->>'seccion' else seccion end, puesto = case when ok then nullif(p->>'puesto','') else puesto end,
    motivo = case when ok then null else left(nullif(trim(p->>'motivo'),''),300) end, revisada_por = privado.mi_nombre(), revisada_el = now() where id = (p->>'id')::uuid and user_id = privado.negocio() returning * into v;
  if v.id is null then raise exception 'No encontramos esa consulta.'; end if;
  perform privado.avisar(v.user_id, v.autor, case when ok then 'tarea' else 'info' end, case when not ok then 'Pepe no publicó tu aporte' when v.tipo = 'pregunta' then 'Pepe ya tiene tu respuesta' else 'Publicamos tu aporte: gracias' end, v.titulo || coalesce(': ' || v.motivo, ''), 'ayuda', 'revisada-' || v.id || '-' || to_char(now(),'YYYYMMDDHH24MISS'));
end $$;
create or replace function public.me_sirvio(p_consulta uuid) returns void language sql security definer set search_path = '' as $$
  update public.consultas set sirvio = case when auth.uid() = any(sirvio) then array_remove(sirvio, auth.uid()) else sirvio || auth.uid() end where id = p_consulta and user_id = privado.negocio() and estado = 'Publicada' and autor <> auth.uid() $$;
revoke execute on function public.enviar_consulta(jsonb), public.revisar_consulta(jsonb), public.me_sirvio(uuid) from public, anon;
grant execute on function public.enviar_consulta(jsonb), public.revisar_consulta(jsonb), public.me_sirvio(uuid) to authenticated;
revoke execute on function privado.modera() from public; grant execute on function privado.modera() to authenticated;
revoke execute on function privado.viaje_de_turno(), privado.viaje_de_orden(), privado.avisos_viaje(), privado.viaje_mio(text, boolean) from public;
grant execute on function privado.viaje_mio(text, boolean) to authenticated;
notify pgrst, 'reload schema';


-- ===== respaldos.sql =====
-- Copia diaria dentro de la base. Va al final, DESPUÉS de traslados.sql.
-- Cuida de borrados y errores de uso. NO reemplaza una copia afuera: si se pierde el proyecto entero, se pierde también.

create schema if not exists respaldos;
revoke all on schema respaldos from public, anon, authenticated;
create table if not exists respaldos.copias (id bigint generated always as identity primary key, fecha date not null, tabla text not null, filas int not null, huella text not null, datos jsonb not null, creada timestamptz not null default now(), unique (fecha, tabla));
alter table respaldos.copias enable row level security;
revoke all on respaldos.copias from public, anon, authenticated;
create or replace function privado.respaldar() returns int language plpgsql security definer set search_path = '' as $$
declare t text; d jsonb; n int; antes int; hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date; total int := 0;
begin
  -- Afuera quedan los registros técnicos: límites de consultas y teléfonos que reciben avisos
  for t in select c.relname from pg_catalog.pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname not in ('consultas_publicas','dispositivos','usos_ia','avisos') order by 1 loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''), count(*) from public.%I x', t) into d, n;
    if t in ('reparaciones','clientes','cobros') then
      select c.filas into antes from respaldos.copias c where c.tabla = t and c.fecha < hoy order by c.fecha desc limit 1;
      if n < antes then perform privado.avisar_a(privado.principal(), 'administrar', 'urgente', '⚠️ Hay menos datos que ayer', t || ': había ' || antes || ' y ahora hay ' || n || '. La copia de ayer está guardada.', 'dashboard', 'respaldo-' || t || '-' || hoy); end if;
    end if;
    insert into respaldos.copias(fecha, tabla, filas, huella, datos) values (hoy, t, n, md5(d::text), d) on conflict (fecha, tabla) do update set filas = excluded.filas, huella = excluded.huella, datos = excluded.datos, creada = now();
    total := total + n;
  end loop;
  insert into respaldos.copias(fecha, tabla, filas, huella, datos) select hoy, 'cuentas', count(*), md5(coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email))::text, '')), coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email)), '[]') from auth.users u
    on conflict (fecha, tabla) do update set filas = excluded.filas, huella = excluded.huella, datos = excluded.datos, creada = now();
  -- Se guardan 14 días y la primera copia de cada mes durante 6 meses
  delete from respaldos.copias c where c.fecha < hoy - 14 and (c.fecha < hoy - 186 or c.fecha <> (select min(m.fecha) from respaldos.copias m where date_trunc('month', m.fecha) = date_trunc('month', c.fecha)));
  return total;
end $$;
revoke execute on function privado.respaldar() from public, anon, authenticated;
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('copia-diaria', '30 6,20 * * *', 'select privado.respaldar()'); end if; end $$;

-- Para mirar una copia: select fecha, tabla, filas from respaldos.copias order by fecha desc, tabla;
-- Para recuperar lo que falte de una tabla (no pisa lo que existe):
--   insert into public.clientes select x.* from respaldos.copias c, jsonb_populate_recordset(null::public.clientes, c.datos) x where c.tabla = 'clientes' and c.fecha = '2026-12-28' on conflict (id) do nothing;


-- ===== tema.sql =====
-- Colores de cada taller y fotos de ingreso en el PDF del cliente. Va DESPUÉS de respaldos.sql.

alter table public.negocio add column if not exists tema jsonb;
alter table public.negocio drop constraint if exists negocio_tema_check;
alter table public.negocio add constraint negocio_tema_check check (tema is null or coalesce(tema->>'principal' ~ '^#[0-9a-f]{6}$' and tema->>'fondo' in ('noche','negro','grafito') and length(tema::text) < 120, false));

create or replace function public.taller_publico() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('slug', n.slug, 'nombre', coalesce(n.nombre,'Microfix'), 'modulos', n.modulos, 'telefono', n.telefono, 'instagram', n.instagram, 'principal', x.id = privado.principal(), 'tema', n.tema,
    'logo', n.logo, 'direccion', n.direccion, 'horario', n.horario, 'email', n.email, 'web', n.web, 'facebook', n.facebook, 'tiktok', n.tiktok, 'link_sena', n.link_sena)
  from (select privado.negocio_publico() id) x left join public.negocio n on n.user_id = x.id where x.id is not null $$;

-- El PDF que baja el cliente sale igual que el del mostrador: se le suman los colores del taller de esa orden
create or replace function public.tema_orden(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select n.tema from public.reparaciones r join public.negocio n on n.user_id = r.user_id where length(p_codigo) = 32 and r.codigo = p_codigo $$;
revoke execute on function public.tema_orden(text) from public;
grant execute on function public.tema_orden(text) to anon, authenticated;

-- Solo la usa la función del servidor, que arma los enlaces que vencen
create or replace function public.fotos_orden(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('cara', x.cara, 'marcas', x.marcas, 'ruta', x.ruta, 'deposito', x.deposito) order by x.cara desc nulls last, x.created_at), '[]')
  from (select f.* from public.fotos f join public.reparaciones r on r.id = f.reparacion_id where length(p_codigo) = 32 and r.codigo = p_codigo and f.momento = 'ingreso' order by f.created_at limit 4) x $$;
revoke execute on function public.fotos_orden(text) from public, anon, authenticated;
grant execute on function public.fotos_orden(text) to service_role;
notify pgrst, 'reload schema';


-- ===== asistencia.sql =====
-- A quién va el repuesto cuando llega, y quién cerró cada orden. Va DESPUÉS de tema.sql.

alter table public.reparaciones add column if not exists cerro_por text, add column if not exists cerro_el timestamptz, add column if not exists asistencia text,
  add column if not exists asistencia_motivo text check (length(asistencia_motivo) <= 200), add column if not exists entrego_por text;

-- El registro lo escribe la base: desde la app no se puede poner el nombre de otro
create or replace function privado.quien_cierra() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_taller text[] := array['Ingresado','Diagnosticando','Presupuestado','En reparación'];
  v_motivo text := nullif(trim(coalesce(new.asistencia_motivo,'')),'');
begin
  if tg_op = 'INSERT' then
    new.cerro_por := null; new.cerro_el := null; new.asistencia := null; new.asistencia_motivo := null; new.entrego_por := null;
    return new;
  end if;
  new.cerro_por := old.cerro_por; new.cerro_el := old.cerro_el; new.asistencia := old.asistencia; new.asistencia_motivo := old.asistencia_motivo; new.entrego_por := old.entrego_por;
  if new.estado is not distinct from old.estado then return new; end if;
  if new.estado = any(v_taller) then
    -- Se reabre: el cierre anterior queda en los movimientos
    new.cerro_por := null; new.cerro_el := null; new.asistencia := null; new.asistencia_motivo := null;
  elsif old.estado = any(v_taller) then
    new.cerro_por := privado.mi_nombre(); new.cerro_el := now();
    if auth.uid() is not null and new.operario_id is not null and new.operario_id is distinct from privado.mi_operario() and privado.es_admin()
      and not new.sin_reparacion and new.presupuesto_estado is distinct from 'Rechazado' then
      new.asistencia := case when (privado.acceso()).rol = 'gerente' then 'gerencia' else 'administración' end;
      new.asistencia_motivo := left(v_motivo, 200);
    end if;
  end if;
  new.entrego_por := case when new.estado = 'Entregado' then privado.mi_nombre() end;
  return new;
end $$;
drop trigger if exists zz_quien_cierra on public.reparaciones;
create trigger zz_quien_cierra before insert or update on public.reparaciones for each row execute function privado.quien_cierra();

-- El técnico se entera si le pasan la orden a otro o si gerencia se la cierra
create or replace function privado.avisos_asistencia() returns trigger language plpgsql security definer set search_path = '' as $$
declare v text := new.nro_orden || ' · ' || trim(concat_ws(' ', new.marca, new.modelo));
begin
  if new.operario_id is distinct from old.operario_id and old.operario_id is not null and new.estado in ('Ingresado','Diagnosticando','Presupuestado','En reparación') then
    perform privado.avisar(new.user_id, privado.persona_de(new.user_id, old.operario_id), 'info', 'Esta orden ya no la tenés vos', v || coalesce(': pasó a ' || (select o.nombre from public.operarios o where o.id = new.operario_id), ''), 'tareas', 'orden-' || new.id || '-paso-' || to_char(now(),'YYYYMMDDHH24MISS'));
  end if;
  if new.asistencia is not null and old.asistencia is null then
    perform privado.avisar(new.user_id, privado.persona_de(new.user_id, new.operario_id), 'info', new.cerro_por || ' cerró tu orden', v || coalesce(': ' || new.asistencia_motivo, ''), 'tareas', 'orden-' || new.id || '-asistencia-' || to_char(now(),'YYYYMMDDHH24MISS'));
  end if;
  return null;
end $$;
drop trigger if exists zz_avisos_asistencia on public.reparaciones;
create trigger zz_avisos_asistencia after update on public.reparaciones for each row execute function privado.avisos_asistencia();
revoke execute on function privado.quien_cierra(), privado.avisos_asistencia() from public, anon, authenticated;

-- La orden pasa a quien recibe el repuesto
create or replace function privado.dar_orden(p_reparacion uuid, p_operario uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_operario is null then return; end if;
  if not exists (select 1 from public.operarios where id = p_operario and user_id = privado.negocio()) then raise exception 'Elegí un técnico del taller'; end if;
  update public.reparaciones set operario_id = p_operario where id = p_reparacion and user_id = privado.negocio() and operario_id is distinct from p_operario and estado in ('Ingresado','Diagnosticando','Presupuestado','En reparación');
end $$;
revoke execute on function privado.dar_orden(uuid, uuid) from public, anon, authenticated;

drop function if exists public.recibir_compra(uuid, numeric);
create or replace function public.recibir_compra(p_id uuid, p_costo numeric default null, p_operario uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.compras; s uuid;
begin
  if not privado.gestiona_compras() then raise exception 'Tu usuario no puede recibir compras'; end if;
  select * into c from public.compras where id = p_id and user_id = privado.negocio() and estado <> 'Recibido' for update;
  if not found then raise exception 'La compra no existe o ya fue recibida'; end if;
  -- Primero la orden, así el aviso «Llegó tu repuesto» le llega a la persona correcta
  if c.reparacion_id is not null then perform privado.dar_orden(c.reparacion_id, p_operario); end if;
  s := c.stock_id;
  if s is null then
    insert into public.stock(user_id, nombre, categoria, modelos, cantidad, minimo, costo_unitario, proveedor)
    values (c.user_id, c.descripcion, c.categoria, c.modelo, c.cantidad, 0, coalesce(p_costo,0), c.proveedor) returning id into s;
  else
    update public.stock set cantidad = coalesce(cantidad,0) + c.cantidad, costo_unitario = coalesce(p_costo, costo_unitario) where id = s;
  end if;
  update public.compras set estado = 'Recibido', stock_id = s where id = c.id;
  update public.reparaciones set stock_id = s, costo_pieza = case when coalesce(costo_pieza,0) = 0 then coalesce(p_costo,0) else costo_pieza end
    where id = c.reparacion_id and stock_id is null and not stock_descontado and not sin_repuesto;
end $$;
drop function if exists public.entregar_repuesto(uuid);
create or replace function public.entregar_repuesto(p_reparacion uuid, p_operario uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones;
begin
  if not privado.gestiona_compras() then raise exception 'Tu usuario no puede entregar repuestos'; end if;
  perform privado.dar_orden(p_reparacion, p_operario);
  select * into r from public.reparaciones where id = p_reparacion and user_id = privado.negocio() for update;
  if not found or r.stock_id is null then raise exception 'Esta orden no tiene un repuesto reservado'; end if;
  if r.stock_descontado then raise exception 'Este repuesto ya se entregó'; end if;
  if r.operario_id is null then raise exception 'Elegí a qué técnico se lo das'; end if;
  perform public.entregar_stock(r.stock_id, r.operario_id, r.id);
  update public.reparaciones set stock_descontado = true where id = r.id;
end $$;
revoke execute on function public.recibir_compra(uuid, numeric, uuid), public.entregar_repuesto(uuid, uuid) from public, anon;
grant execute on function public.recibir_compra(uuid, numeric, uuid), public.entregar_repuesto(uuid, uuid) to authenticated;
notify pgrst, 'reload schema';


-- ===== numero_libre.sql =====
-- Dos órdenes nunca chocan por el número: si ya está usado, la base pone el siguiente. Va DESPUÉS de asistencia.sql.

create or replace function privado.numero_libre() returns trigger language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if new.user_id is null then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('orden-' || new.user_id::text, 0));
  if coalesce(trim(new.nro_orden),'') = '' or (new.nro_orden ~ '^ORD-\d{1,8}$' and exists (select 1 from public.reparaciones r where r.user_id = new.user_id and r.nro_orden = new.nro_orden)) then
    select coalesce(max(substring(r.nro_orden from 5)::int), 0) + 1 into n from public.reparaciones r where r.user_id = new.user_id and r.nro_orden ~ '^ORD-\d{1,8}$';
    new.nro_orden := 'ORD-' || case when n < 10000 then lpad(n::text, 4, '0') else n::text end;
  end if;
  return new;
end $$;
revoke execute on function privado.numero_libre() from public, anon, authenticated;
drop trigger if exists aa_numero_libre on public.reparaciones;
create trigger aa_numero_libre before insert on public.reparaciones for each row execute function privado.numero_libre();


-- ===== presencia.sql =====
-- Solo se le da trabajo a quien está hoy. Va DESPUÉS de numero_libre.sql.

alter table public.operarios add column if not exists ausente boolean not null default false;
create table if not exists privado.presencias (user_id uuid primary key references auth.users(id) on delete cascade, visto_el timestamptz not null default now(), salio boolean not null default false);
revoke all on privado.presencias from public, anon, authenticated;

-- Está: usó el panel hoy y no cerró la sesión. En un taller de una sola persona no se controla
create or replace function privado.motivo_ausente(p_operario uuid) returns text language sql stable security definer set search_path = '' as $$
  select case
    when o.ausente then 'no está viniendo'
    when o.externo or o.id = privado.mi_operario() then null
    when (select count(*) from public.equipo e where e.dueno_id = o.user_id and e.activo) < 2 then null
    when not exists (select 1 from public.equipo e where e.operario_id = o.id and e.activo) then 'no tiene usuario'
    when not exists (select 1 from public.equipo e join privado.presencias p on p.user_id = e.user_id where e.operario_id = o.id and e.activo and not p.salio
      and (p.visto_el at time zone 'America/Argentina/Buenos_Aires')::date = (now() at time zone 'America/Argentina/Buenos_Aires')::date) then 'hoy no inició sesión'
  end from public.operarios o where o.id = p_operario $$;
revoke execute on function privado.motivo_ausente(uuid) from public, anon, authenticated;

-- La app la llama al abrir y cada 2 minutos. p_activo: alguien está usando la pantalla, no es una computadora que quedó prendida
create or replace function public.presencia(p_activo boolean default false) returns table (operario_id uuid, motivo text) language plpgsql security definer set search_path = '' as $$
begin
  if privado.negocio() is null then return; end if;
  if p_activo then insert into privado.presencias(user_id) values (auth.uid()) on conflict (user_id) do update set visto_el = now(), salio = false; end if;
  return query select o.id, privado.motivo_ausente(o.id) from public.operarios o where o.user_id = privado.negocio();
end $$;
create or replace function public.marcar_salida() returns void language sql security definer set search_path = '' as $$ update privado.presencias set salio = true where user_id = auth.uid() $$;
revoke execute on function public.presencia(boolean), public.marcar_salida() from public, anon;
grant execute on function public.presencia(boolean), public.marcar_salida() to authenticated;

create or replace function privado.cuidar_asignacion() returns trigger language plpgsql security definer set search_path = '' as $$
declare m text;
begin
  if new.operario_id is null or auth.uid() is null or new.estado not in ('Ingresado','Diagnosticando','Presupuestado','En reparación') then return new; end if;
  if tg_op = 'UPDATE' and new.operario_id is not distinct from old.operario_id then return new; end if;
  m := privado.motivo_ausente(new.operario_id);
  if m is null then return new; end if;
  -- Una orden nueva nunca se pierde por esto: entra sin técnico
  if tg_op = 'INSERT' then new.operario_id := null; return new; end if;
  raise exception 'No se puede asignar a %: %', (select o.nombre from public.operarios o where o.id = new.operario_id), m;
end $$;
create or replace function privado.cuidar_entrega() returns trigger language plpgsql security definer set search_path = '' as $$
declare m text := privado.motivo_ausente(new.operario_id);
begin
  if new.estado = 'Entregado' and auth.uid() is not null and m is not null then raise exception 'No se le puede dar el repuesto a %: %', (select o.nombre from public.operarios o where o.id = new.operario_id), m; end if;
  return new;
end $$;
revoke execute on function privado.cuidar_asignacion(), privado.cuidar_entrega() from public, anon, authenticated;
drop trigger if exists aa_cuidar_asignacion on public.reparaciones;
create trigger aa_cuidar_asignacion before insert or update on public.reparaciones for each row execute function privado.cuidar_asignacion();
drop trigger if exists aa_cuidar_entrega on public.entregas;
create trigger aa_cuidar_entrega before insert on public.entregas for each row execute function privado.cuidar_entrega();
notify pgrst, 'reload schema';


-- ===== recepcion_guiada.sql =====
-- Recepción guiada: lo que se probó con el cliente, lo que vio recepción y lo que se le devolvió

alter table public.reparaciones add column if not exists recepcion jsonb;
alter table public.reparaciones drop constraint if exists reparaciones_recepcion_check;
alter table public.reparaciones add constraint reparaciones_recepcion_check check (recepcion is null or (jsonb_typeof(recepcion) = 'object' and length(recepcion::text) <= 3000));

-- Cómo llegó el equipo y la prueba los anota recepción; el técnico los ve pero no los cambia
create or replace function privado.cuidar_estado_equipo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not privado.recepcion() and not privado.es_admin() then new.estado_equipo := old.estado_equipo; new.recepcion := old.recepcion; end if;
  return new;
end $$;

-- Las recepciones hechas a fondo son las que habilitan más herramientas
create or replace function privado.hechos(p_dueno uuid, p_quien text) returns jsonb language sql stable security definer set search_path = '' as $$
  with m as (select tabla, accion, detalle, detalle->'estado'->>1 e from public.movimientos where dueno_id = p_dueno and quien = p_quien)
  select jsonb_build_object(
    'ingreso', count(*) filter (where tabla = 'reparaciones' and accion = 'Alta'),
    'recepcion', count(*) filter (where tabla = 'reparaciones' and accion = 'Alta' and detalle->'recepcion'->>'completa' = 'true'),
    'diagnostico', count(*) filter (where tabla = 'reparaciones' and accion = 'Cambio' and e in ('Presupuestado','En reparación')),
    'terminado', count(*) filter (where tabla = 'reparaciones' and accion = 'Cambio' and e in ('Listo','Sin solución')),
    'aviso', count(*) filter (where tabla = 'reparaciones' and accion = 'Cambio' and (detalle ? 'ultima_novedad' or e = 'Cliente notificado')),
    'entrega', count(*) filter (where tabla = 'reparaciones' and accion = 'Cambio' and e = 'Entregado'),
    'turno', count(*) filter (where tabla = 'turnos' and accion = 'Cambio' and e in ('Confirmado','Rechazado')),
    'compra', count(*) filter (where tabla = 'compras' and accion = 'Cambio' and e in ('Pedido','Recibido','No se consigue')),
    'repuesto', count(*) filter (where tabla = 'entregas' and accion = 'Cambio' and e in ('Usado','A devolver')),
    'cobro', count(*) filter (where tabla = 'cobros' and accion = 'Alta'),
    'cierre', count(*) filter (where tabla = 'cierres' and accion = 'Alta')) from m $$;

-- El cliente ve la prueba en su orden, pero no la nota interna de recepción
create or replace function public.orden_cliente(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'orden', jsonb_build_object('codigo', r.codigo, 'nro_orden', r.nro_orden, 'fecha', r.fecha, 'cliente_nombre', r.cliente_nombre,
      'cliente_dni', case when length(regexp_replace(coalesce(r.cliente_dni,''),'\D','','g')) > 5 then '*****' || right(regexp_replace(r.cliente_dni,'\D','','g'),3) end,
      'cliente_tel', case when length(regexp_replace(coalesce(r.cliente_tel,''),'\D','','g')) > 7 then '*****' || right(regexp_replace(r.cliente_tel,'\D','','g'),4) end,
      'marca', r.marca, 'modelo', r.modelo, 'imei', r.imei, 'tipo', r.tipo, 'descripcion', r.descripcion, 'accesorios', r.accesorios, 'estado_equipo', r.estado_equipo,
      'recepcion', r.recepcion - 'nota' - 'nivel' - 'completa', 'condiciones', r.condiciones,
      'precio_total', case when r.estado <> 'Diagnosticando' then r.precio_total end, 'sena', r.sena),
    'fotos', coalesce((select jsonb_agg(jsonb_build_object('cara', f.cara, 'marcas', f.marcas) order by f.created_at) from public.fotos f where f.reparacion_id = r.id and f.momento = 'ingreso'), '[]'),
    'negocio', (select jsonb_build_object('nombre', n.nombre, 'logo', n.logo, 'direccion', n.direccion, 'telefono', n.telefono, 'horario', n.horario, 'condiciones', n.condiciones, 'email', n.email, 'web', n.web, 'instagram', n.instagram,
      'facebook', n.facebook, 'tiktok', n.tiktok, 'titular_legal', n.titular_legal, 'cuit', n.cuit, 'condicion_iva', n.condicion_iva) from public.negocio n where n.user_id = r.user_id),
    'pago', case when r.estado in ('Listo para retirar','Cliente notificado') and not r.sin_reparacion and r.precio_total > s.pagado then jsonb_build_object('saldo', r.precio_total - s.pagado,
      'alias', (select a.alias_pago from public.agenda a where a.user_id = r.user_id), 'titular', (select a.titular from public.agenda a where a.user_id = r.user_id), 'link', (select n.link_pago from public.negocio n where n.user_id = r.user_id)) end)
  from public.reparaciones r cross join lateral (select coalesce(sum(case when c.tipo = 'Ingreso' then c.monto else -c.monto end), 0) pagado from public.cobros c where c.reparacion_id = r.id and c.anulado is null) s
  where length(p_codigo) = 32 and r.codigo = p_codigo $$;
revoke execute on function public.orden_cliente(text) from public;
grant execute on function public.orden_cliente(text) to anon, authenticated;
-- La clave del teléfono va aparte: nadie lee la tabla, se pide de a una, queda anotado quién la vio y se borra sola al entregar
create table if not exists privado.claves_equipo (
  reparacion_id uuid primary key references public.reparaciones(id) on delete cascade,
  tipo text not null check (tipo in ('PIN','Contraseña','Patrón')), clave text not null check (length(clave) between 1 and 60),
  cargada timestamptz not null default now());
alter table privado.claves_equipo enable row level security;
revoke all on privado.claves_equipo from public, anon, authenticated;

create or replace function public.guardar_acceso(p_reparacion uuid, p_modo text, p_tipo text default null, p_clave text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones; v jsonb;
begin
  if not privado.recepcion() and not privado.es_admin() then raise exception 'El acceso al equipo lo carga recepción'; end if;
  if p_modo not in ('deja','sin_clave','niega') or p_modo is null then raise exception 'Elegí si el cliente deja acceso'; end if;
  select * into r from public.reparaciones where id = p_reparacion and user_id = privado.negocio() for update;
  if r.id is null then raise exception 'No encontramos esa orden'; end if;
  if r.estado = 'Entregado' then raise exception 'El equipo ya se entregó'; end if;
  delete from privado.claves_equipo where reparacion_id = r.id;
  if p_modo = 'deja' then
    if coalesce(trim(p_clave),'') = '' then raise exception 'Falta la clave del equipo'; end if;
    insert into privado.claves_equipo(reparacion_id, tipo, clave) values (r.id, p_tipo, trim(p_clave));
  end if;
  v := coalesce(r.recepcion, '{}'::jsonb) || jsonb_build_object('acceso', jsonb_build_object('modo', p_modo, 'acepta', true, 'cuando', now()));
  update public.reparaciones set recepcion = v where id = r.id;
  return v;
end $$;
create or replace function public.ver_acceso(p_reparacion uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones; c privado.claves_equipo;
begin
  select * into r from public.reparaciones where id = p_reparacion and user_id = privado.negocio();
  if r.id is null or not (privado.es_admin() or coalesce(r.operario_id = privado.mi_operario(), false)) then raise exception 'La clave la ve solo el técnico que tiene el equipo'; end if;
  select * into c from privado.claves_equipo where reparacion_id = r.id;
  if c.reparacion_id is null then raise exception 'No hay ninguna clave guardada'; end if;
  insert into public.movimientos(dueno_id, quien, tabla, accion, registro_id, detalle) values (r.user_id, privado.mi_nombre(), 'reparaciones', 'Vio la clave', r.id, jsonb_build_object('nro_orden', r.nro_orden));
  return jsonb_build_object('tipo', c.tipo, 'clave', c.clave);
end $$;
create or replace function privado.borrar_clave() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'Entregado' then delete from privado.claves_equipo where reparacion_id = new.id; end if;
  return null;
end $$;
revoke execute on function privado.borrar_clave() from public, anon, authenticated;
drop trigger if exists zz_borrar_clave on public.reparaciones;
create trigger zz_borrar_clave after update of estado on public.reparaciones for each row execute function privado.borrar_clave();
revoke execute on function public.guardar_acceso(uuid, text, text, text), public.ver_acceso(uuid) from public, anon;
grant execute on function public.guardar_acceso(uuid, text, text, text), public.ver_acceso(uuid) to authenticated;
notify pgrst, 'reload schema';


-- ===== novedades_al_trabajar.sql =====
-- Al pausar se cuenta cómo quedó, para terminar hace falta diagnóstico y foto, y gerencia puede tomar el tiempo. Va DESPUÉS de recepcion_guiada.sql.

-- Trabaja en una orden quien la tiene asignada, o administración cuando interviene. El tiempo queda a nombre de quien lo hizo
create or replace function privado.trabaja_en(p_orden uuid) returns public.reparaciones language sql stable security definer set search_path = '' as $$
  select r.* from public.reparaciones r where r.id = p_orden and r.user_id = privado.negocio() and privado.mi_operario() is not null and (r.operario_id = privado.mi_operario() or privado.es_admin()) $$;
revoke execute on function privado.trabaja_en(uuid) from public;

create or replace function public.empezar_trabajo(p_orden uuid, p_estimado int) returns public.trabajos language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones; o uuid := privado.mi_operario(); t public.trabajos;
begin
  r := privado.trabaja_en(p_orden);
  if r.id is null then raise exception 'Esa orden no está asignada a vos.'; end if;
  if r.estado not in ('Ingresado','Diagnosticando','En reparación') then raise exception 'Este equipo no está para trabajar ahora.'; end if;
  select * into t from public.trabajos where operario_id = o and fin is null for update;
  if t.reparacion_id = r.id then return t; end if;
  if t.id is not null then raise exception 'Primero pausá % y contá cómo quedó.', coalesce((select x.nro_orden from public.reparaciones x where x.id = t.reparacion_id), 'el otro equipo'); end if;
  insert into public.trabajos(user_id, reparacion_id, operario_id, estimado) values (r.user_id, r.id, o, least(2880, greatest(5, coalesce(p_estimado, 60)))) returning * into t;
  return t;
end $$;

create or replace function public.pausar_con_novedad(p_novedad text, p_falta text default null) returns void language plpgsql security definer set search_path = '' as $$
declare t public.trabajos; n text := trim(coalesce(p_novedad,'')); f text := trim(coalesce(p_falta,''));
begin
  if length(n) < 5 then raise exception 'Contá qué encontraste o qué hiciste antes de pausar.'; end if;
  update public.trabajos set fin = now(), pausa = left(n, 120) where operario_id = privado.mi_operario() and user_id = privado.negocio() and fin is null returning * into t;
  if t.id is null then raise exception 'No hay ningún cronómetro en marcha.'; end if;
  insert into public.avances(user_id, reparacion_id, operario_id, quien, tipo, texto)
    values (t.user_id, t.reparacion_id, t.operario_id, privado.mi_nombre(), 'nota', left(n || case when f <> '' then ' · Falta: ' || f else '' end, 500));
end $$;
revoke execute on function public.pausar_con_novedad(text, text) from public, anon;
grant execute on function public.pausar_con_novedad(text, text) to authenticated;
-- Una pestaña vieja no puede pausar sin contar la novedad
create or replace function public.pausar_trabajo(p_motivo text) returns void language plpgsql security definer set search_path = '' as $$
begin raise exception 'Actualizá la página: ahora, al pausar, se anota cómo quedó el equipo.'; end $$;

create or replace function public.anotar_avance(p_orden uuid, p_tipo text, p_texto text, p_mas int default 0) returns void language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones; o uuid := privado.mi_operario(); x text := left(trim(coalesce(p_texto,'')),500);
begin
  r := privado.trabaja_en(p_orden);
  if r.id is null then raise exception 'Esa orden no está asignada a vos.'; end if;
  if p_tipo = 'paso' and exists (select 1 from public.avances where reparacion_id = r.id and tipo = 'paso' and texto = x) then delete from public.avances where reparacion_id = r.id and tipo = 'paso' and texto = x;
  else insert into public.avances(user_id, reparacion_id, operario_id, quien, tipo, texto) values (r.user_id, r.id, o, privado.mi_nombre(), p_tipo, x); end if;
  update public.trabajos set ultima = now(), estimado = least(2880, estimado + least(480, greatest(0, coalesce(p_mas,0)))) where operario_id = o and reparacion_id = r.id and fin is null;
  if p_tipo = 'trabado' then perform privado.avisar_a(r.user_id, 'general', 'tarea', privado.mi_nombre() || ' necesita ayuda', r.nro_orden || ' · ' || coalesce(r.modelo,'') || ': ' || x, 'dashboard', 'trabado-' || r.id || '-' || to_char(now(),'YYYYMMDDHH24')); end if;
end $$;

-- Reparado o irreparable: siempre con diagnóstico y al menos una foto del trabajo
create or replace function privado.exigir_informe() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or new.estado is not distinct from old.estado or new.estado not in ('Listo','Sin solución') or old.estado not in ('Ingresado','Diagnosticando','Presupuestado','En reparación') then return new; end if;
  if length(trim(coalesce(new.diagnostico,''))) < 10 then raise exception 'Falta el diagnóstico de %: escribí qué tenía y qué se hizo.', new.nro_orden; end if;
  if not exists (select 1 from public.fotos f where f.reparacion_id = new.id and f.momento in ('diagnostico','final')) then raise exception 'Falta una foto del trabajo en %.', new.nro_orden; end if;
  return new;
end $$;
revoke execute on function privado.exigir_informe() from public;
drop trigger if exists zz_exigir_informe on public.reparaciones;
create trigger zz_exigir_informe before update on public.reparaciones for each row execute function privado.exigir_informe();
notify pgrst, 'reload schema';


-- ===== consulta_y_viajes.sql =====
-- La consulta pública muestra solo órdenes del taller de esa página, y recibir una compra cierra su viaje. Va DESPUÉS de novedades_al_trabajar.sql.

create or replace function public.consultar_estado(p_dato text) returns table (nro_orden text, equipo text, estado text, ingreso date) language plpgsql security definer set search_path = '' as $$
declare
  d text := left(regexp_replace(coalesce(p_dato,''), '\D', '', 'g'), 12);
  h json := nullif(current_setting('request.headers', true),'')::json;
  v_ip text := coalesce(h->>'cf-connecting-ip', trim(split_part(h->>'x-forwarded-for', ',', -1)), '?');
begin
  delete from public.consultas_publicas where momento < now() - interval '1 day';
  if (select count(*) from public.consultas_publicas q where q.ip = v_ip and q.momento > now() - interval '10 minutes') >= 15 then
    raise exception 'Demasiadas consultas. Probá de nuevo en unos minutos.';
  end if;
  insert into public.consultas_publicas(ip) values (v_ip);
  if d = '' then return; end if;
  return query
    select r.nro_orden, trim(concat_ws(' ', r.marca, r.modelo)), r.estado, r.fecha
    from public.reparaciones r left join public.clientes c on c.id = r.cliente_id
    where r.user_id = privado.negocio_publico() and case when length(d) >= 7
      then d in (regexp_replace(coalesce(r.cliente_dni,''), '\D', '', 'g'), regexp_replace(coalesce(c.dni,''), '\D', '', 'g'))
      else ltrim(regexp_replace(coalesce(r.nro_orden,''), '\D', '', 'g'), '0') = ltrim(d, '0') and ltrim(d,'0') <> ''
    end
    order by r.created_at desc limit 5;
end $$;

-- El repuesto ya llegó: nadie tiene que salir a buscarlo
create or replace function privado.viaje_de_compra() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.viajes set estado = 'Cancelado', nota = case when new.estado = 'Recibido' then 'El repuesto ya llegó al local' else 'Se canceló la compra' end
    where compra_id = new.id and tipo = 'compra' and estado in ('Pendiente','En camino');
  return null;
end $$;
revoke execute on function privado.viaje_de_compra() from public;
drop trigger if exists viaje_de_compra on public.compras;
create trigger viaje_de_compra after update of estado on public.compras for each row when (new.estado in ('Recibido','Cancelada') and old.estado is distinct from new.estado) execute function privado.viaje_de_compra();
notify pgrst, 'reload schema';


-- ===== quien_pone_precio.sql =====
-- El técnico diagnostica; el precio lo pone y lo manda quien atiende o administración. Va DESPUÉS de consulta_y_viajes.sql.

alter table public.reparaciones add column if not exists a_cotizar boolean not null default false;
create or replace function privado.pone_precios() returns boolean language sql stable security definer set search_path = '' as $$ select auth.uid() is null or coalesce(current_setting('microfix.quien', true),'') in ('Cliente','Traslado') or privado.recepcion() or privado.es_admin() $$;
revoke execute on function privado.pone_precios() from public;

create or replace function privado.cuidar_precios() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.estado <> 'Diagnosticando' then new.a_cotizar := false; end if;
  if privado.pone_precios() then return new; end if;
  if new.estado = 'Presupuestado' and old.estado <> 'Presupuestado' then raise exception 'El presupuesto lo manda quien atiende. Tocá «Diagnóstico listo».'; end if;
  if new.estado = 'Sin solución' and old.estado <> 'Sin solución' then new.precio_mo := 0; new.precio_total := 0; new.costo_pieza := 0;
  else
    new.precio_mo := old.precio_mo; new.precio_total := old.precio_total;
    -- El costo cambia solo al recibir una compra o al devolver un repuesto
    if coalesce(new.costo_pieza,0) <> 0 and not privado.gestiona_compras() then new.costo_pieza := old.costo_pieza; end if;
  end if;
  return new;
end $$;
revoke execute on function privado.cuidar_precios() from public;
drop trigger if exists aa_cuidar_precios on public.reparaciones;
create trigger aa_cuidar_precios before update on public.reparaciones for each row execute function privado.cuidar_precios();

create or replace function privado.pedir_precio() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.trabajos set fin = now(), pausa = 'Diagnóstico listo' where reparacion_id = new.id and fin is null;
  perform privado.avisar_a(new.user_id, 'recepcion', 'tarea', '💲 Falta ponerle precio', new.nro_orden || ' · ' || trim(concat_ws(' ', new.marca, new.modelo)) || ': el diagnóstico está listo', 'reps', 'orden-' || new.id || '-precio-' || to_char(now(),'YYYYMMDDHH24MI'));
  return null;
end $$;
revoke execute on function privado.pedir_precio() from public;
drop trigger if exists zz_pedir_precio on public.reparaciones;
create trigger zz_pedir_precio after update of a_cotizar on public.reparaciones for each row when (new.a_cotizar and not old.a_cotizar) execute function privado.pedir_precio();

-- Quien atiende puede mandar el presupuesto de una orden que diagnosticó otro
do $$ declare f text := pg_get_functiondef('public.reparacion_reglas()'::regprocedure); a text := 'and not (v_recepcion and old.estado = ''Presupuestado'' and new.estado = ''En reparación'')'; begin
  if position('old.a_cotizar' in f) = 0 then
    if position(a in f) = 0 then raise exception 'reparacion_reglas cambió: revisar quien_pone_precio.sql'; end if;
    execute replace(f, a, a || ' and not (v_recepcion and old.a_cotizar and new.estado in (''Presupuestado'',''En reparación''))');
  end if;
end $$;

-- Lo que se le informa al cliente sobre una pieza recuperada. Una cámara o una tapa no salen de una placa
create or replace function privado.texto_donante(p_orden uuid) returns text language sql stable security definer set search_path = '' as $$
  select case when count(*) = 0 then null else 'La reparación incluye ' || case when count(*) = 1 then 'una pieza recuperada' else 'piezas recuperadas' end || ' de ' || case when bool_or(e.repuesto ~* '(c[aá]mara|pantalla|m[oó]dulo|bater[ií]a|parlante|tapa|flex|marco|auricular)') then 'un equipo' else 'una placa' end || ' donante compatible: '
    || string_agg(case when e.repuesto ~* '^(pmic|ic)$' then upper(e.repuesto) else e.repuesto end, ', ' order by e.created_at) || '.' end from public.entregas e where e.reparacion_id = p_orden and e.origen = 'Scrap' $$;
revoke execute on function privado.texto_donante(uuid) from public;

-- El cliente no ve nada de scrap mientras se diagnostica, ni nunca el equipo donante. Con el presupuesto se le informa la pieza recuperada
create or replace function public.ver_orden(p_codigo text) returns table(nro_orden text, equipo text, falla text, estado text, ingreso date, informe text, presupuesto text, total numeric, sena numeric, condiciones text) language sql stable security definer set search_path = '' as $$
  select r.nro_orden, trim(concat_ws(' ', r.marca, r.modelo)), r.tipo, r.estado, r.fecha,
    nullif(concat_ws(E'\n\n', nullif(r.info_cliente,''), case when r.estado not in ('Ingresado','Diagnosticando') then privado.texto_donante(r.id) end), ''),
    r.presupuesto_estado, case when r.presupuesto_estado is not null then r.precio_total end, r.sena, r.condiciones
  from public.reparaciones r where length(p_codigo) = 32 and r.codigo = p_codigo $$;
notify pgrst, 'reload schema';


-- ===== stock_de_scrap.sql =====
-- Stock de scrap: cada placa o equipo donante queda guardado, con las piezas que ya se le sacaron. Va DESPUÉS de quien_pone_precio.sql.

create table if not exists public.placas_scrap (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
  modelo text not null check (length(modelo) between 2 and 120), nota text check (length(nota) <= 300),
  agotada boolean not null default false, cargada_por uuid default auth.uid(), created_at timestamptz not null default now());
create index if not exists placas_scrap_taller on public.placas_scrap(user_id, agotada);
alter table public.placas_scrap enable row level security;
revoke all on public.placas_scrap from anon, authenticated;
drop trigger if exists registrar on public.placas_scrap;
create trigger registrar after insert or update or delete on public.placas_scrap for each row execute function privado.registrar();
alter table public.entregas add column if not exists placa_id uuid references public.placas_scrap(id);
create index if not exists entregas_placa on public.entregas(placa_id);

create or replace function privado.toca_scrap() returns boolean language sql stable security definer set search_path = '' as $$ select privado.negocio() is not null and (privado.mi_operario() is not null or privado.gestiona_compras() or privado.maneja_stock()) $$;
revoke execute on function privado.toca_scrap() from public;

create or replace function public.stock_scrap() returns table(id uuid, modelo text, nota text, agotada boolean, fecha timestamptz, piezas jsonb) language sql stable security definer set search_path = '' as $$
  select p.id, p.modelo, p.nota, p.agotada, p.created_at,
    coalesce((select jsonb_agg(jsonb_build_object('pieza', e.repuesto, 'orden', r.nro_orden, 'fecha', e.created_at) order by e.created_at) from public.entregas e left join public.reparaciones r on r.id = e.reparacion_id where e.placa_id = p.id), '[]')
  from public.placas_scrap p where p.user_id = privado.negocio() and privado.toca_scrap() order by p.agotada, p.created_at desc $$;

create or replace function public.guardar_placa(p_id uuid, p_modelo text, p_nota text, p_agotada boolean) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if not privado.toca_scrap() then raise exception 'No tenés permiso para cambiar el scrap'; end if;
  if length(trim(coalesce(p_modelo,''))) < 2 then raise exception 'Elegí el modelo de la placa'; end if;
  if p_id is null then insert into public.placas_scrap(user_id, modelo, nota) values (privado.negocio(), left(trim(p_modelo),120), nullif(left(trim(p_nota),300),'')) returning id into v;
  else
    update public.placas_scrap p set modelo = left(trim(p_modelo),120), nota = nullif(left(trim(p_nota),300),''), agotada = coalesce(p_agotada,false) where p.id = p_id and p.user_id = privado.negocio() returning p.id into v;
    if v is null then raise exception 'Esa placa no existe'; end if;
  end if;
  return v;
end $$;

-- La pieza sale de una placa del stock de scrap. Si no se elige una, va a la disponible de ese modelo, y si no hay, la placa se guarda sola
drop function if exists public.usar_scrap(uuid,text,text);
create or replace function public.usar_scrap(p_reparacion uuid, p_pieza text, p_donante text, p_placa uuid default null) returns void language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones; p public.placas_scrap;
begin
  select * into r from public.reparaciones where id = p_reparacion and user_id = privado.negocio() for update;
  if not found or not (coalesce(r.operario_id = privado.mi_operario(), false) or privado.gestiona_compras()) then raise exception 'Esta orden no es tuya'; end if;
  if r.estado not in ('Diagnosticando','Presupuestado','En reparación') then raise exception 'El scrap se carga mientras se diagnostica o repara'; end if;
  if length(trim(coalesce(p_pieza,''))) < 2 or (p_placa is null and length(trim(coalesce(p_donante,''))) < 2) then raise exception 'Completá la pieza y el modelo del que salió'; end if;
  if p_placa is not null then
    select * into p from public.placas_scrap where id = p_placa and user_id = r.user_id;
    if not found then raise exception 'Esa placa no existe'; end if;
    if p.agotada then raise exception 'Esa placa está marcada como agotada'; end if;
  else
    select * into p from public.placas_scrap where user_id = r.user_id and not agotada and lower(modelo) = lower(left(trim(p_donante),120)) order by created_at limit 1;
    if not found then insert into public.placas_scrap(user_id, modelo) values (r.user_id, left(trim(p_donante),120)) returning * into p; end if;
  end if;
  insert into public.entregas(user_id, reparacion_id, repuesto, operario_id, estado, origen, donante, placa_id, cerrado_el) values (r.user_id, r.id, left(trim(p_pieza),120), r.operario_id, 'Usado', 'Scrap', p.modelo, p.id, now());
  if not r.stock_descontado then
    update public.reparaciones set stock_id = null, sin_repuesto = true, costo_pieza = 0 where id = r.id;
    delete from public.compras where reparacion_id = r.id and estado = 'Pendiente';
  end if;
end $$;
revoke execute on function public.stock_scrap(), public.guardar_placa(uuid,text,text,boolean), public.usar_scrap(uuid,text,text,uuid) from public, anon;
grant execute on function public.stock_scrap(), public.guardar_placa(uuid,text,text,boolean), public.usar_scrap(uuid,text,text,uuid) to authenticated;

-- Lo que ya se había cargado antes también pasa al stock de scrap
insert into public.placas_scrap(user_id, modelo, cargada_por, created_at) select distinct on (e.user_id, lower(e.donante)) e.user_id, e.donante, null::uuid, e.created_at from public.entregas e where e.origen = 'Scrap' and e.placa_id is null and length(e.donante) >= 2 order by e.user_id, lower(e.donante), e.created_at;
update public.entregas e set placa_id = p.id from public.placas_scrap p where e.origen = 'Scrap' and e.placa_id is null and p.user_id = e.user_id and lower(p.modelo) = lower(e.donante);

notify pgrst, 'reload schema';


-- ===== costo_y_proveedor.sql =====
-- Costo del repuesto por proveedor y mano de obra que se calcula sola. Va DESPUÉS de stock_de_scrap.sql.

create table if not exists public.precios_proveedor (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
  proveedor text not null check (length(proveedor) between 2 and 60), tipo text not null, marca text not null, modelo text not null,
  calidad text not null default '' check (length(calidad) <= 80), costo numeric not null check (costo > 0),
  origen text not null default 'lista' check (origen in ('lista','orden')), actualizado timestamptz not null default now(),
  claves text[] not null default '{}');
create index if not exists precios_proveedor_buscar on public.precios_proveedor(user_id, tipo);
alter table public.precios_proveedor enable row level security;
revoke all on public.precios_proveedor from anon, authenticated;
alter table public.reparaciones add column if not exists proveedor_pieza text check (length(proveedor_pieza) <= 60);
-- Qué versión se eligió: OLED, incell (LCD), con marco... La ve el técnico, para no mezclar repuestos
alter table public.reparaciones add column if not exists calidad_pieza text check (length(calidad_pieza) <= 100);

-- Los proveedores escriben «A21S / A02 / A12» o «REDMI NOTE 12 / 12 PRO»: se separa en un nombre corto por modelo
create or replace function privado.clave_repuesto(t text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(privado.clave_modelo(regexp_replace(lower(coalesce(t,'')), '\y(zte|blade|lg|tcl|alcatel|huawei|honor|infinix|tecno|realme|noblex|oppo)\y', '', 'g'), false), '^(iphone|moto)', '') $$;
create or replace function privado.claves_de_lista(p_marca text, p_modelo text) returns text[] language plpgsql immutable set search_path = '' as $$
declare l text[]; x text; p text; pre text; c text; i int := 0; sal text[] := '{}';
begin
  l := regexp_split_to_array(regexp_replace(regexp_replace(lower(coalesce(p_modelo,'')), '\([^)]*\)|oferta línea pro', ' ', 'g'), '\y4g/5g\y', '', 'g'), '\s*/\s*|,');
  p := trim(l[1]); pre := case when p ~ '\d' then trim(coalesce(substring(p from '^((?:[^\d\s]+\s+)*)\S*\d'),'')) else '' end;
  foreach x in array l loop
    i := i + 1; x := trim(x); continue when x = '';
    if lower(p_marca) = 'xiaomi' and (i > 1 or x ~ '^note') and x ~ '^(note|a\d)' then x := 'redmi ' || x;
    elsif lower(p_marca) = 'xiaomi' and i > 1 and x ~ '^[xmfc]\d' then x := 'poco ' || x;
    elsif i > 1 and x !~ '\d' and x !~ '^(moto )?one' then x := p || ' ' || x;
    elsif i > 1 and x ~ '^\d' then x := pre || ' ' || x; end if;
    c := privado.clave_repuesto(x);
    if c <> '' and not c = any(sal) then sal := sal || c; end if;
  end loop;
  return sal;
end $$;
create or replace function privado.poner_claves() returns trigger language plpgsql security definer set search_path = '' as $$ begin new.claves := privado.claves_de_lista(new.marca, new.modelo); return new; end $$;
revoke execute on function privado.clave_repuesto(text), privado.claves_de_lista(text,text), privado.poner_claves() from public;
drop trigger if exists poner_claves on public.precios_proveedor;
create trigger poner_claves before insert or update on public.precios_proveedor for each row execute function privado.poner_claves();

-- Precios de ese repuesto. La lista agrupa marcas («Alcatel y TCL»); un iPhone es Apple
create or replace function privado.precios_de(p_neg uuid, p_tipo text, p_marca text, p_modelo text) returns setof public.precios_proveedor language sql stable security definer set search_path = '' as $$
  select x.* from public.precios_proveedor x where x.user_id = p_neg and x.tipo = p_tipo and privado.clave_repuesto(p_modelo) = any(x.claves)
    and (coalesce(p_marca,'') = '' or x.marca = 'Otras marcas' or position(lower(p_marca) in lower(case x.marca when 'iPhone' then 'Apple' else x.marca end)) > 0) $$;
revoke execute on function privado.precios_de(uuid,text,text,text) from public;

-- Lo que cuesta ese repuesto en cada proveedor. Los que no tienen precio cargado van al final, para poder elegirlos igual
drop function if exists public.costos_de(text,text,text);
create function public.costos_de(p_tipo text, p_marca text, p_modelo text) returns table(proveedor text, calidad text, costo numeric, origen text, actualizado timestamptz, modelo text) language sql stable security definer set search_path = '' as $$
  with permiso as (select privado.negocio() n where privado.recepcion() or privado.es_admin() or privado.gestiona_compras()),
  hay as (select x.* from permiso, privado.precios_de(permiso.n, p_tipo, p_marca, p_modelo) x)
  select t.proveedor, t.calidad, t.costo, t.origen, t.actualizado, t.modelo from (
    select h.proveedor, h.calidad, h.costo, h.origen, h.actualizado, h.modelo, 0 orden from hay h
    union all select v.nombre, '', null, 'lista', null, null, 1 from public.proveedores v, permiso where v.user_id = permiso.n and v.activo and not exists (select 1 from hay h where lower(h.proveedor) = lower(v.nombre))) t
  order by t.orden, t.costo, t.proveedor limit 60 $$;
revoke execute on function public.costos_de(text,text,text) from public, anon;
grant execute on function public.costos_de(text,text,text) to authenticated;

-- Si cambia el costo y el total queda igual, la mano de obra es la diferencia. El técnico no cambia el proveedor
create or replace function privado.calcular_mano_de_obra() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not privado.pone_precios() and not privado.gestiona_compras() then new.proveedor_pieza := old.proveedor_pieza; new.calidad_pieza := old.calidad_pieza; end if;
  if coalesce(new.costo_pieza,0) = 0 and coalesce(old.costo_pieza,0) > 0 then new.proveedor_pieza := null; new.calidad_pieza := null; end if;
  if new.costo_pieza is distinct from old.costo_pieza and new.precio_total is not distinct from old.precio_total and new.precio_mo is not distinct from old.precio_mo and coalesce(new.precio_total,0) > 0 then
    new.precio_mo := greatest(0, new.precio_total - coalesce(new.recargo,0) - coalesce(new.costo_pieza,0));
  end if;
  return new;
end $$;
revoke execute on function privado.calcular_mano_de_obra() from public;
drop trigger if exists ab_calcular_mano_de_obra on public.reparaciones;
create trigger ab_calcular_mano_de_obra before update on public.reparaciones for each row execute function privado.calcular_mano_de_obra();

-- Lo que se escribe a mano en una orden queda para la próxima vez
create or replace function privado.recordar_costo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if length(trim(coalesce(new.proveedor_pieza,''))) < 2 or coalesce(new.costo_pieza,0) <= 0 or coalesce(new.modelo,'') = '' or coalesce(new.tipo,'') = '' or new.tipo like '% + %' then return null; end if;
  if tg_op = 'UPDATE' and new.costo_pieza is not distinct from old.costo_pieza and new.proveedor_pieza is not distinct from old.proveedor_pieza and new.calidad_pieza is not distinct from old.calidad_pieza then return null; end if;
  if exists (select 1 from privado.precios_de(new.user_id, new.tipo, new.marca, new.modelo) x where lower(x.proveedor) = lower(trim(new.proveedor_pieza)) and x.costo = new.costo_pieza) then return null; end if;
  delete from public.precios_proveedor x where x.user_id = new.user_id and x.origen = 'orden' and x.tipo = new.tipo and lower(x.proveedor) = lower(trim(new.proveedor_pieza)) and x.calidad = left(concat_ws(' · ', nullif(new.calidad_pieza,''), 'a mano'),80) and x.id in (select y.id from privado.precios_de(new.user_id, new.tipo, new.marca, new.modelo) y);
  insert into public.precios_proveedor(user_id, proveedor, tipo, marca, modelo, calidad, costo, origen) values (new.user_id, trim(new.proveedor_pieza), new.tipo, coalesce(new.marca,''), new.modelo, left(concat_ws(' · ', nullif(new.calidad_pieza,''), 'a mano'),80), new.costo_pieza, 'orden');
  return null;
end $$;
revoke execute on function privado.recordar_costo() from public;
drop trigger if exists zz_recordar_costo on public.reparaciones;
create trigger zz_recordar_costo after insert or update on public.reparaciones for each row execute function privado.recordar_costo();
-- Carga una lista: @proveedor|tipo|marca, #calidad y «MODELO=costo;...». Reemplaza la anterior de ese proveedor, tipo y marca.
-- Las listas de costos NO van en el repositorio, que es público: se cargan directo en la base
create or replace function privado.cargar_lista(p_neg uuid, p_fecha timestamptz, p_texto text) returns int language plpgsql security definer set search_path = '' as $$
declare r text; h text[]; cal text := ''; v text; n int := 0;
begin
  foreach r in array string_to_array(p_texto, E'\n') loop
    continue when trim(r) = '';
    if left(r,1) = '@' then h := string_to_array(substr(r,2),'|'); cal := '';
      delete from public.precios_proveedor where user_id = p_neg and origen = 'lista' and proveedor = h[1] and tipo = h[2] and marca = h[3];
    elsif left(r,1) = '#' then cal := substr(r,2);
    else foreach v in array string_to_array(r,';') loop
      insert into public.precios_proveedor(user_id,proveedor,tipo,marca,modelo,calidad,costo,actualizado) values (p_neg,h[1],h[2],h[3],split_part(v,'=',1),cal,split_part(v,'=',2)::numeric,p_fecha); n := n + 1; end loop;
    end if;
  end loop;
  return n;
end $$;
revoke execute on function privado.cargar_lista(uuid,timestamptz,text) from public;
-- El cliente ve la marca y la calidad de lo que se le instala. Nunca el proveedor, el costo ni los datos técnicos del taller
create or replace function privado.repuesto_cliente(p_tipo text, p_calidad text) returns text language sql immutable set search_path = '' as $$
  select 'Repuesto que se instala: ' || case p_tipo when 'Cambio de pantalla' then 'pantalla ' when 'Batería' then 'batería ' else '' end || c || '.'
  from (select trim(regexp_replace(coalesce(p_calidad,''), '\s*\((sin )?ic removible\)|\s*·\s*(con|sin) marco', '', 'gi')) c) x where c <> '' $$;
revoke execute on function privado.repuesto_cliente(text,text) from public;
create or replace function public.ver_orden(p_codigo text) returns table(nro_orden text, equipo text, falla text, estado text, ingreso date, informe text, presupuesto text, total numeric, sena numeric, condiciones text) language sql stable security definer set search_path = '' as $$
  select r.nro_orden, trim(concat_ws(' ', r.marca, r.modelo)), r.tipo, r.estado, r.fecha,
    nullif(concat_ws(E'\n\n', nullif(r.info_cliente,''), case when r.estado not in ('Ingresado','Diagnosticando') then privado.repuesto_cliente(r.tipo, r.calidad_pieza) end, case when r.estado not in ('Ingresado','Diagnosticando') then privado.texto_donante(r.id) end), ''),
    r.presupuesto_estado, case when r.presupuesto_estado is not null then r.precio_total end, r.sena, r.condiciones
  from public.reparaciones r where length(p_codigo) = 32 and r.codigo = p_codigo $$;

notify pgrst, 'reload schema';


-- ===== comprobación: nada de lo cargado puede haber cambiado =====
do $$ declare n int; begin
  if (select huella from antes where tabla = 'reparaciones') is distinct from (select count(*) || ' ' || coalesce(md5(string_agg(concat_ws('|', coalesce(x.id::text, chr(0x2205)), coalesce(x.user_id::text, chr(0x2205)), coalesce(x.cliente_nombre::text, chr(0x2205)), coalesce(x.cliente_tel::text, chr(0x2205)), coalesce(x.cliente_email::text, chr(0x2205)), coalesce(x.cliente_id::text, chr(0x2205)), coalesce(x.marca::text, chr(0x2205)), coalesce(x.modelo::text, chr(0x2205)), coalesce(x.tipo::text, chr(0x2205)), coalesce(x.descripcion::text, chr(0x2205)), coalesce(x.estado::text, chr(0x2205)), coalesce(x.operario_id::text, chr(0x2205)), coalesce(x.costo_pieza::text, chr(0x2205)), coalesce(x.precio_mo::text, chr(0x2205)), coalesce(x.precio_total::text, chr(0x2205)), coalesce(x.fecha::text, chr(0x2205)), coalesce(x.created_at::text, chr(0x2205))), '~' order by x.id)), '') from public.reparaciones x) then raise exception 'Cambió algo en reparaciones. No se guardó nada.'; end if;
  if (select huella from antes where tabla = 'clientes') is distinct from (select count(*) || ' ' || coalesce(md5(string_agg(concat_ws('|', coalesce(x.id::text, chr(0x2205)), coalesce(x.user_id::text, chr(0x2205)), coalesce(x.nombre::text, chr(0x2205)), coalesce(x.telefono::text, chr(0x2205)), coalesce(x.email::text, chr(0x2205)), coalesce(x.notas::text, chr(0x2205)), coalesce(x.fecha::text, chr(0x2205)), coalesce(x.created_at::text, chr(0x2205))), '~' order by x.id)), '') from public.clientes x) then raise exception 'Cambió algo en clientes. No se guardó nada.'; end if;
  if (select huella from antes where tabla = 'operarios') is distinct from (select count(*) || ' ' || coalesce(md5(string_agg(concat_ws('|', coalesce(x.id::text, chr(0x2205)), coalesce(x.user_id::text, chr(0x2205)), coalesce(x.nombre::text, chr(0x2205)), coalesce(x.telefono::text, chr(0x2205)), coalesce(x.email::text, chr(0x2205)), coalesce(x.rol::text, chr(0x2205)), coalesce(x.created_at::text, chr(0x2205))), '~' order by x.id)), '') from public.operarios x) then raise exception 'Cambió algo en operarios. No se guardó nada.'; end if;
  if (select huella from antes where tabla = 'stock') is distinct from (select count(*) || ' ' || coalesce(md5(string_agg(concat_ws('|', coalesce(x.id::text, chr(0x2205)), coalesce(x.user_id::text, chr(0x2205)), coalesce(x.nombre::text, chr(0x2205)), coalesce(x.categoria::text, chr(0x2205)), coalesce(x.cantidad::text, chr(0x2205)), coalesce(x.minimo::text, chr(0x2205)), coalesce(x.costo_unitario::text, chr(0x2205)), coalesce(x.proveedor::text, chr(0x2205)), coalesce(x.created_at::text, chr(0x2205))), '~' order by x.id)), '') from public.stock x) then raise exception 'Cambió algo en stock. No se guardó nada.'; end if;
  if (select huella from antes where tabla = 'gastos') is distinct from (select count(*) || ' ' || coalesce(md5(string_agg(concat_ws('|', coalesce(x.id::text, chr(0x2205)), coalesce(x.user_id::text, chr(0x2205)), coalesce(x.concepto::text, chr(0x2205)), coalesce(x.monto::text, chr(0x2205)), coalesce(x.fecha::text, chr(0x2205)), coalesce(x.categoria::text, chr(0x2205)), coalesce(x.created_at::text, chr(0x2205))), '~' order by x.id)), '') from public.gastos x) then raise exception 'Cambió algo en gastos. No se guardó nada.'; end if;
  select count(*) into n from numeros_antes a join public.reparaciones r using (id) where r.nro_orden is distinct from a.nro_orden and r.notas not like '%Nº anterior: ' || a.nro_orden;
  if n > 0 then raise exception 'Hay % números de orden cambiados sin aviso.', n; end if;
  select count(*) into n from numeros_antes a join public.reparaciones r using (id) where r.notas is distinct from a.notas and r.nro_orden is not distinct from a.nro_orden;
  if n > 0 then raise exception 'Cambiaron % notas.', n; end if;
end $$;
