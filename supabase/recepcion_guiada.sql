-- Recepción guiada: lo que se probó con el cliente, lo que vio recepción y lo que se le devolvió
begin;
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
notify pgrst, 'reload schema';
commit;
