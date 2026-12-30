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
commit;
