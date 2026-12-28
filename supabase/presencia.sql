-- Solo se le da trabajo a quien está hoy. Va DESPUÉS de numero_libre.sql.
begin;
alter table public.operarios add column if not exists ausente boolean not null default false;
create table if not exists privado.presencias (user_id uuid primary key references auth.users(id) on delete cascade, visto_el timestamptz not null default now(), salio boolean not null default false);
revoke all on privado.presencias from public, anon, authenticated;

-- Está: usó el panel hoy y no cerró la sesión. En un taller de una sola persona no se controla
create or replace function privado.motivo_ausente(p_operario uuid) returns text language sql stable security definer set search_path = '' as $$
  select case
    when o.ausente then 'no está viniendo'
    when o.externo or o.id = privado.mi_operario() then null
    when (select count(*) from public.equipo e where e.dueno_id = o.user_id and e.activo) < 2 then null
    when not exists (select 1 from public.equipo e where e.operario_id = o.id and e.activo) then 'no tiene usuario'
    when not exists (select 1 from public.equipo e join privado.presencias p on p.user_id = e.user_id where e.operario_id = o.id and e.activo and not p.salio
      and (p.visto_el at time zone 'America/Argentina/Buenos_Aires')::date = (now() at time zone 'America/Argentina/Buenos_Aires')::date) then 'hoy no inició sesión'
  end from public.operarios o where o.id = p_operario $$;
revoke execute on function privado.motivo_ausente(uuid) from public, anon, authenticated;

-- La app la llama al abrir y cada 2 minutos. p_activo: alguien está usando la pantalla, no es una computadora que quedó prendida
create or replace function public.presencia(p_activo boolean default false) returns table (operario_id uuid, motivo text) language plpgsql security definer set search_path = '' as $$
begin
  if privado.negocio() is null then return; end if;
  if p_activo then insert into privado.presencias(user_id) values (auth.uid()) on conflict (user_id) do update set visto_el = now(), salio = false; end if;
  return query select o.id, privado.motivo_ausente(o.id) from public.operarios o where o.user_id = privado.negocio();
end $$;
create or replace function public.marcar_salida() returns void language sql security definer set search_path = '' as $$ update privado.presencias set salio = true where user_id = auth.uid() $$;
revoke execute on function public.presencia(boolean), public.marcar_salida() from public, anon;
grant execute on function public.presencia(boolean), public.marcar_salida() to authenticated;

create or replace function privado.cuidar_asignacion() returns trigger language plpgsql security definer set search_path = '' as $$
declare m text;
begin
  if new.operario_id is null or auth.uid() is null or new.estado not in ('Ingresado','Diagnosticando','Presupuestado','En reparación') then return new; end if;
  if tg_op = 'UPDATE' and new.operario_id is not distinct from old.operario_id then return new; end if;
  m := privado.motivo_ausente(new.operario_id);
  if m is null then return new; end if;
  -- Una orden nueva nunca se pierde por esto: entra sin técnico
  if tg_op = 'INSERT' then new.operario_id := null; return new; end if;
  raise exception 'No se puede asignar a %: %', (select o.nombre from public.operarios o where o.id = new.operario_id), m;
end $$;
create or replace function privado.cuidar_entrega() returns trigger language plpgsql security definer set search_path = '' as $$
declare m text := privado.motivo_ausente(new.operario_id);
begin
  if new.estado = 'Entregado' and auth.uid() is not null and m is not null then raise exception 'No se le puede dar el repuesto a %: %', (select o.nombre from public.operarios o where o.id = new.operario_id), m; end if;
  return new;
end $$;
revoke execute on function privado.cuidar_asignacion(), privado.cuidar_entrega() from public, anon, authenticated;
drop trigger if exists aa_cuidar_asignacion on public.reparaciones;
create trigger aa_cuidar_asignacion before insert or update on public.reparaciones for each row execute function privado.cuidar_asignacion();
drop trigger if exists aa_cuidar_entrega on public.entregas;
create trigger aa_cuidar_entrega before insert on public.entregas for each row execute function privado.cuidar_entrega();
notify pgrst, 'reload schema';
commit;
