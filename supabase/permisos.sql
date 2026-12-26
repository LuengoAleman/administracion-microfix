-- MICROFIX: poderes por persona, que da o quita el gerente. Va DESPUÉS de agenda_y_permisos.sql.
begin;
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
commit;
notify pgrst, 'reload schema';
