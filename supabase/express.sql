-- Servicio express, prioridades y avance del técnico. Va DESPUÉS de avisos.sql.
begin;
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
commit;
