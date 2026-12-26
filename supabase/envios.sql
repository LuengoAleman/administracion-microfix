-- MICROFIX: retiros y entregas en franjas fijas, encadenadas con la reparación. Va DESPUÉS de registro_web.sql.
begin;
alter table public.agenda add column if not exists franjas_envio jsonb not null default '[["08:00","10:00"],["19:00","22:00"]]' check (jsonb_typeof(franjas_envio) = 'array' and jsonb_array_length(franjas_envio) <= 4);
alter table public.agenda add column if not exists cupo_envios int not null default 4 check (cupo_envios between 1 and 50);
alter table public.turnos add column if not exists retira_desde timestamptz, add column if not exists retira_hasta timestamptz, add column if not exists entrega_desde timestamptz, add column if not exists entrega_hasta timestamptz;
create index if not exists turnos_retira on public.turnos(user_id, retira_desde) where retira_desde is not null;
create index if not exists turnos_entrega on public.turnos(user_id, entrega_desde) where entrega_desde is not null;
grant update (entrega_desde, entrega_hasta) on public.turnos to authenticated;

-- Próximas franjas con lugar, solo en días que el local abre
create or replace function privado.franjas(p_neg uuid, p_desde timestamptz) returns table (desde timestamptz, hasta timestamptz) language sql stable security definer set search_path = '' as $$
  select v.d, v.h from public.agenda a, generate_series(0, 21) g,
    lateral (select (p_desde at time zone 'America/Argentina/Buenos_Aires')::date + g as dia) x, jsonb_array_elements(a.franjas_envio) f,
    lateral (select (x.dia + (f->>0)::time) at time zone 'America/Argentina/Buenos_Aires' d, (x.dia + (f->>1)::time) at time zone 'America/Argentina/Buenos_Aires' h) v
  where a.user_id = p_neg and jsonb_array_length(coalesce(a.horario->(extract(dow from x.dia)::int::text), '[]')) > 0 and x.dia <> all(a.dias_cerrados) and v.d >= p_desde
    and (select count(*) from public.turnos t where t.user_id = p_neg and v.d in (t.retira_desde, t.entrega_desde) and (t.estado in ('A confirmar','Confirmado','Cumplido') or (t.estado = 'Reservado' and t.created_at > now() - make_interval(mins => a.minutos_espera)))) < a.cupo_envios
  order by 1 $$;
create or replace function public.entregas_envio(p_desde timestamptz) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('desde', x.desde, 'hasta', x.hasta) order by x.desde), '[]') from (select * from privado.franjas(privado.negocio_publico(), greatest(p_desde, now())) limit 2) x $$;
-- Cada retiro trae la reparación que le sigue: el primer horario libre del taller dentro de las 20 horas
create or replace function public.retiros_envio(p_servicio uuid, p_marca text, p_modelo text) returns table (desde timestamptz, hasta timestamptz, inicio timestamptz, minutos int, entregas jsonb) language sql stable security definer set search_path = '' as $$
  with a as (select * from public.agenda where user_id = privado.negocio_publico() and retiro_km > 0), l as (select * from public.turnos_libres(p_servicio, p_marca, p_modelo))
  select f.desde, f.hasta, t.inicio, t.minutos, public.entregas_envio(t.inicio + make_interval(mins => t.minutos)) from a, privado.franjas(a.user_id, now() + make_interval(hours => a.anticipacion_horas)) f,
    lateral (select l.inicio, l.minutos from l where l.inicio >= f.hasta and l.inicio < f.hasta + interval '20 hours' order by 1 limit 1) t
  where f.desde < now() + make_interval(days => a.dias) order by 1 limit 20 $$;

-- Pedir turno con o sin envío. Todo se controla acá, no en el navegador
create or replace function public.pedir_turno(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_modo text := coalesce(p->>'envio',''); v_dir text := left(trim(coalesce(p->>'direccion','')),200); s public.servicios; r record; v_ini timestamptz; v_ent jsonb; e jsonb; v jsonb; v_coordinar boolean;
begin
  if v_modo = '' then return public.reservar_turno(p); end if;
  if v_modo not in ('ambos','retiro','entrega') or not exists (select 1 from public.agenda where user_id = privado.negocio_publico() and retiro_km > 0) then return jsonb_build_object('error','Por ahora no hacemos envíos.'); end if;
  if length(v_dir) < 8 then return jsonb_build_object('error','Escribí la dirección completa.'); end if;
  perform pg_advisory_xact_lock(hashtext('turnos'));
  begin
    select * into s from public.servicios where id = (p->>'servicio')::uuid and user_id = privado.negocio_publico();
    if v_modo in ('ambos','retiro') then
      select * into r from public.retiros_envio(s.id, p->>'marca', p->>'modelo') x where x.desde = (p->>'retira_desde')::timestamptz;
      if not found then return jsonb_build_object('error','Esa franja de retiro se completó. Elegí otra.'); end if;
      v_ini := r.inicio; v_ent := r.entregas;
    else
      v_ini := (p->>'inicio')::timestamptz; v_ent := public.entregas_envio(v_ini + make_interval(mins => privado.minutos_de(s, p->>'marca', p->>'modelo')));
    end if;
    -- Placa y equipos mojados no tienen un tiempo fijo: la entrega se coordina después
    v_coordinar := s.tipo in ('Placa / Componentes','Limpieza química');
    if v_modo <> 'retiro' and not v_coordinar then
      select x into e from jsonb_array_elements(v_ent) x where (x->>'desde')::timestamptz = (p->>'entrega_desde')::timestamptz;
      if e is null then return jsonb_build_object('error','Esa franja de entrega se completó. Elegí otra.'); end if;
    end if;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then return jsonb_build_object('error','Elegí el horario de nuevo.'); end;
  v := public.reservar_turno(p || jsonb_build_object('inicio', v_ini));
  if v ? 'codigo' then
    update public.turnos set retiro = case v_modo when 'ambos' then 'Retirar y entregar: ' when 'retiro' then 'Retirar: ' else 'Entregar: ' end || v_dir,
      retira_desde = case when v_modo <> 'entrega' then r.desde end, retira_hasta = case when v_modo <> 'entrega' then r.hasta end,
      entrega_desde = (e->>'desde')::timestamptz, entrega_hasta = (e->>'hasta')::timestamptz where codigo = v->>'codigo';
  end if;
  return v;
exception when undefined_column or object_not_in_prerequisite_state then return jsonb_build_object('error','Elegí el horario de nuevo.');
end $$;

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
  values (v_neg, n, d, t, jsonb_strip_nulls(jsonb_build_object('servicio',p->'servicio','marca',p->'marca','modelo',p->'modelo','detalle',p->'detalle','inicio',p->'inicio','envio',p->'envio','direccion',p->'direccion','retira_desde',p->'retira_desde','entrega_desde',p->'entrega_desde','servicio_nombre',(select s.nombre from public.servicios s where s.user_id = v_neg and s.id::text = p->>'servicio'))), nullif(left(trim(p->>'retiro'),250),''))
  on conflict (user_id, dni) where estado = 'Pendiente' do update set nombre = excluded.nombre, telefono = excluded.telefono, pedido = excluded.pedido, retiro = excluded.retiro, created_at = now();
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.resolver_registro(p_id uuid, p_aprobar boolean, p_motivo text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.registros; c public.clientes; v jsonb := '{}';
begin
  if not (privado.ve_turnos() or privado.recepcion()) then raise exception 'Tu usuario no confirma registros'; end if;
  select * into r from public.registros where id = p_id and user_id = privado.negocio() and estado = 'Pendiente' for update;
  if not found then raise exception 'Este registro ya se resolvió'; end if;
  if not p_aprobar then update public.registros set estado = 'Rechazado', motivo = left(trim(p_motivo),300) where id = r.id; return v; end if;
  select * into c from public.clientes where user_id = r.user_id and regexp_replace(coalesce(dni,''),'\D','','g') = r.dni order by created_at limit 1;
  if c.id is not null and coalesce(c.telefono,'') <> '' and right(regexp_replace(c.telefono,'\D','','g'),8) <> right(r.telefono,8) then
    raise exception 'Ese DNI ya es de % con otro celular. Confirmá con el cliente y corregilo en Clientes.', c.nombre; end if;
  if c.id is null then insert into public.clientes(user_id, nombre, dni, telefono) values (r.user_id, r.nombre, r.dni, r.telefono);
  elsif coalesce(c.telefono,'') = '' then update public.clientes set telefono = r.telefono where id = c.id; end if;
  update public.registros set estado = 'Aprobado' where id = r.id;
  if coalesce(r.pedido->>'inicio','') <> '' then v := public.pedir_turno(r.pedido || jsonb_build_object('dni', r.dni, 'telefono', r.telefono, 'nombre', r.nombre, 'acepta', true)); end if;
  return v;
end $$;
create or replace function public.ver_turno(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('servicio',t.servicio,'equipo',trim(concat_ws(' ',t.marca,t.modelo)),'inicio',t.inicio,'minutos',t.minutos,'sena',t.sena,'precio_inicial',t.precio_inicial,'condiciones',t.condiciones,'motivo',t.motivo,'retiro',t.retiro,'retiro_km',a.retiro_km,
    'retira_desde',t.retira_desde,'retira_hasta',t.retira_hasta,'entrega_desde',t.entrega_desde,'entrega_hasta',t.entrega_hasta,
    'estado', case when t.estado = 'Reservado' and t.created_at < now() - make_interval(mins => a.minutos_espera) then 'Vencido' else t.estado end,
    'vence', t.created_at + make_interval(mins => a.minutos_espera), 'alias', case when t.estado = 'Reservado' then a.alias_pago end, 'titular', case when t.estado = 'Reservado' then a.titular end,
    'nombre', coalesce(n.nombre,'Microfix'), 'direccion', n.direccion, 'telefono', n.telefono)
  from public.turnos t join public.agenda a on a.user_id = t.user_id left join public.negocio n on n.user_id = t.user_id where length(p_codigo) = 32 and t.codigo = p_codigo $$;
revoke execute on function privado.franjas(uuid, timestamptz), public.entregas_envio(timestamptz), public.retiros_envio(uuid, text, text), public.pedir_turno(jsonb) from public;
grant execute on function public.entregas_envio(timestamptz), public.retiros_envio(uuid, text, text), public.pedir_turno(jsonb) to anon, authenticated;

insert into public.servicios(user_id, orden, nombre, tipo, minutos_presion, minutos_pegado, minutos_iphone, reservable, condiciones)
select privado.negocio_publico(), 6, 'Revisión: no enciende', 'Placa / Componentes', 60, 60, 60, true, E'• Primero lo revisamos y te decimos qué tiene.\n• Te pasamos el presupuesto y no avanzamos sin tu OK.\n• Reparar la placa puede llevar más de un día.\n• Algunos equipos no se pueden recuperar: si pasa, te avisamos.'
where privado.negocio_publico() is not null and not exists (select 1 from public.servicios where user_id = privado.negocio_publico() and tipo = 'Placa / Componentes');
notify pgrst, 'reload schema';
commit;
