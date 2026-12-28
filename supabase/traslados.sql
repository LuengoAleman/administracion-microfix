-- Traslados con mensajero y fotos, y Pepe (ayuda del taller). Va DESPUÉS de express.sql.
begin;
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
commit;
