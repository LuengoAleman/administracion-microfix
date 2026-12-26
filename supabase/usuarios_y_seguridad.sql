-- MICROFIX: usuarios del equipo, permisos por rol y registro de movimientos.
-- Se corre UNA vez, DESPUÉS de actualizacion_tablero.sql, en Supabase > SQL Editor.
--
--   >>> ANTES DE CORRER: cambiá el correo de la línea marcada con <<< por el tuyo <<<
--   Tiene que ser un correo REAL que ya exista en Authentication > Users.
begin;
do $$
declare
  v_correo text := 'CAMBIAR@POR-TU-CORREO.com';   -- <<< ACÁ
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
    execute format('update public.%I set creado_por = coalesce(creado_por, user_id), user_id = %L where user_id is distinct from %L', t, v_dueno, v_dueno);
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

commit;
notify pgrst, 'reload schema';
