-- MICROFIX: seguimiento de cada repuesto entregado y caja diaria. Va DESPUÉS de permisos.sql.
begin;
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
commit;
notify pgrst, 'reload schema';
