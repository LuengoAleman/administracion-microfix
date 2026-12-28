-- A quién va el repuesto cuando llega, y quién cerró cada orden. Va DESPUÉS de tema.sql.
begin;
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
commit;
