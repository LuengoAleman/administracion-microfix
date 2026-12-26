-- MICROFIX: ingreso guiado, fotos, presupuestos y compras. Va DESPUÉS de usuarios_y_seguridad.sql.
begin;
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
commit;
notify pgrst, 'reload schema';
