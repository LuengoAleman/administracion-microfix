-- MICROFIX: registro de clientes desde la web, con confirmación del local. Va DESPUÉS de precios.sql.
begin;
create table if not exists public.registros (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), nombre text not null, dni text not null, telefono text not null,
  pedido jsonb not null default '{}' check (length(pedido::text) < 4000), retiro text check (length(retiro) <= 250), estado text not null default 'Pendiente' check (estado in ('Pendiente','Aprobado','Rechazado')), motivo text, created_at timestamptz not null default now()
);
create unique index if not exists registros_pendiente on public.registros(user_id, dni) where estado = 'Pendiente';
alter table public.registros enable row level security;
revoke all on public.registros from anon, authenticated;
grant select on public.registros to authenticated;
create policy "ver" on public.registros for select to authenticated using (user_id = (select privado.negocio()) and ((select privado.ve_turnos()) or (select privado.recepcion())));

-- El cliente pide el alta. Siempre se le contesta lo mismo, para no revelar quién está registrado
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
  values (v_neg, n, d, t, jsonb_strip_nulls(jsonb_build_object('servicio',p->'servicio','marca',p->'marca','modelo',p->'modelo','detalle',p->'detalle','inicio',p->'inicio','servicio_nombre',(select s.nombre from public.servicios s where s.user_id = v_neg and s.id::text = p->>'servicio'))), nullif(left(trim(p->>'retiro'),250),''))
  on conflict (user_id, dni) where estado = 'Pendiente' do update set nombre = excluded.nombre, telefono = excluded.telefono, pedido = excluded.pedido, retiro = excluded.retiro, created_at = now();
  return jsonb_build_object('ok', true);
end $$;
-- El local confirma: se crea el cliente y, si el horario sigue libre, queda reservado esperando la seña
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
  if r.pedido ? 'inicio' and r.pedido->>'inicio' <> '' then
    v := public.reservar_turno(r.pedido || jsonb_build_object('dni', r.dni, 'telefono', r.telefono, 'nombre', r.nombre, 'acepta', true));
    if v ? 'codigo' and r.retiro is not null then update public.turnos set retiro = r.retiro where codigo = v->>'codigo'; end if;
  end if;
  return v;
end $$;
create or replace function public.opciones_turno() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', coalesce(n.nombre,'Microfix'), 'direccion', n.direccion, 'telefono', n.telefono, 'horario', n.horario, 'solo_registrados', a.solo_registrados, 'retiro_km', a.retiro_km,
    'servicios', coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'nombre',s.nombre,'tipo',s.tipo,'precio_inicial',s.precio_inicial,'sena',s.sena,'condiciones',s.condiciones) order by s.orden, s.nombre)
      from public.servicios s where s.user_id = a.user_id and s.reservable and s.activo), '[]'))
  from public.agenda a left join public.negocio n on n.user_id = a.user_id where a.user_id = privado.negocio_publico() $$;
revoke execute on function public.solicitar_registro(jsonb), public.resolver_registro(uuid, boolean, text) from public, anon;
grant execute on function public.solicitar_registro(jsonb) to anon, authenticated;
grant execute on function public.resolver_registro(uuid, boolean, text) to authenticated;
create trigger registrar after insert or update or delete on public.registros for each row execute function privado.registrar();
notify pgrst, 'reload schema';
commit;
