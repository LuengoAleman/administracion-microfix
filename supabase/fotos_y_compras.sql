-- MICROFIX: fotos de frente y dorso con marcas, compras unidas a los turnos fotos que manda el cliente y retiro a domicilio. Va DESPUÉS de repuestos_y_caja.sql.
begin;
-- 1) Fotos de ingreso: qué lado es y qué daños se marcaron. Una vez guardadas no se modifican.
alter table public.fotos add column if not exists cara text check (cara in ('frente','dorso'));
alter table public.fotos add column if not exists marcas jsonb not null default '[]' check (jsonb_typeof(marcas) = 'array' and jsonb_array_length(marcas) <= 30 and length(marcas::text) < 8000);
alter policy "crear" on public.fotos with check (user_id = (select privado.negocio()) and exists (select 1 from public.reparaciones r where r.id = reparacion_id) and (momento <> 'ingreso' or (select privado.recepcion())));

-- 2) Compras unidas al turno: una sola por turno, pasa a la orden cuando llega el equipo y se quita si el turno se cae
alter table public.compras add column if not exists turno_id uuid references public.turnos(id) on delete set null;
create unique index if not exists compras_turno on public.compras(turno_id) where turno_id is not null;
create or replace function privado.compra_turno() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.reparacion_id is not null and old.reparacion_id is null then
    update public.compras set reparacion_id = new.reparacion_id where turno_id = new.id and reparacion_id is null and estado <> 'Recibido';
  end if;
  if new.estado is distinct from old.estado and new.estado in ('Rechazado','Cancelado','No vino') then
    delete from public.compras where turno_id = new.id and estado = 'Pendiente';
  end if;
  return null;
end $$;
drop trigger if exists compra_turno on public.turnos;
create trigger compra_turno after update on public.turnos for each row execute function privado.compra_turno();
revoke execute on function privado.compra_turno() from public, anon;

-- 3) Fotos que manda el cliente al pedir turno: solo frente y dorso, una de cada una, durante la primera hora
alter table public.turnos add column if not exists fotos text[] not null default '{}';
grant update (marca, modelo) on public.turnos to authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('turnos','turnos',false,3145728,array['image/jpeg']) on conflict (id) do nothing;
create or replace function privado.turno_acepta_foto(p_ruta text) returns boolean language sql stable security definer set search_path = '' as $$
  select p_ruta ~ '^[0-9a-f]{32}/(frente|dorso)\.jpg$' and exists (select 1 from public.turnos t where t.codigo = split_part(p_ruta,'/',1) and t.estado in ('Reservado','A confirmar') and t.created_at > now() - interval '1 hour') $$;
create or replace function privado.turno_foto_visible(p_codigo text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.turnos t where t.codigo = p_codigo and t.user_id = privado.negocio() and (privado.ve_turnos() or privado.recepcion() or coalesce(t.operario_id = privado.mi_operario(), false))) $$;
revoke execute on function privado.turno_acepta_foto(text), privado.turno_foto_visible(text) from public;
grant execute on function privado.turno_acepta_foto(text) to anon, authenticated;
grant execute on function privado.turno_foto_visible(text) to authenticated;
drop policy if exists "turnos subir" on storage.objects; drop policy if exists "turnos ver" on storage.objects;
create policy "turnos subir" on storage.objects for insert to anon, authenticated with check (bucket_id = 'turnos' and privado.turno_acepta_foto(name));
create policy "turnos ver" on storage.objects for select to authenticated using (bucket_id = 'turnos' and privado.turno_foto_visible((storage.foldername(name))[1]));

-- 4) Retiro a domicilio y datos que se suman después de reservar
alter table public.turnos add column if not exists retiro text check (length(retiro) <= 250);
alter table public.agenda add column if not exists retiro_km numeric not null default 3 check (retiro_km between 0 and 100);
create or replace function public.completar_turno(p_codigo text, p_retiro text default null) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('microfix.quien', 'Cliente', true);
  update public.turnos t set
    fotos = coalesce((select array_agg(split_part(split_part(o.name,'/',2),'.',1) order by o.name desc) from storage.objects o where o.bucket_id = 'turnos' and o.name in (p_codigo || '/frente.jpg', p_codigo || '/dorso.jpg')), '{}'),
    retiro = coalesce(t.retiro, case when t.cliente_id is not null and exists (select 1 from public.agenda a where a.user_id = t.user_id and a.retiro_km > 0) then nullif(left(trim(p_retiro),250),'') end)
    where length(p_codigo) = 32 and t.codigo = p_codigo and t.estado in ('Reservado','A confirmar') and t.created_at > now() - interval '1 hour';
  return found;
end $$;
revoke execute on function public.completar_turno(text,text) from public;
grant execute on function public.completar_turno(text,text) to anon, authenticated;
create or replace function public.opciones_turno() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', coalesce(n.nombre,'Microfix'), 'direccion', n.direccion, 'telefono', n.telefono, 'solo_registrados', a.solo_registrados, 'retiro_km', a.retiro_km,
    'servicios', coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'nombre',s.nombre,'precio_inicial',s.precio_inicial,'sena',s.sena,'condiciones',s.condiciones) order by s.orden, s.nombre)
      from public.servicios s where s.user_id = a.user_id and s.reservable and s.activo), '[]'))
  from public.agenda a left join public.negocio n on n.user_id = a.user_id where a.user_id = privado.negocio_publico() $$;
create or replace function public.ver_turno(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('servicio',t.servicio,'equipo',trim(concat_ws(' ',t.marca,t.modelo)),'inicio',t.inicio,'minutos',t.minutos,'sena',t.sena,'precio_inicial',t.precio_inicial,'condiciones',t.condiciones,'motivo',t.motivo,'retiro',t.retiro,'retiro_km',a.retiro_km,
    'estado', case when t.estado = 'Reservado' and t.created_at < now() - make_interval(mins => a.minutos_espera) then 'Vencido' else t.estado end,
    'vence', t.created_at + make_interval(mins => a.minutos_espera), 'alias', case when t.estado = 'Reservado' then a.alias_pago end, 'titular', case when t.estado = 'Reservado' then a.titular end,
    'nombre', coalesce(n.nombre,'Microfix'), 'direccion', n.direccion, 'telefono', n.telefono)
  from public.turnos t join public.agenda a on a.user_id = t.user_id left join public.negocio n on n.user_id = t.user_id where length(p_codigo) = 32 and t.codigo = p_codigo $$;
notify pgrst, 'reload schema';
commit;
