-- MICROFIX: nivel de ayuda de cada persona y avance según lo que ya hizo. Va DESPUÉS de guardia_viaje.sql.
-- El nivel cambia la ayuda que se muestra, nunca los permisos.
begin;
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
commit;
