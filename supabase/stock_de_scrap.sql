-- Stock de scrap: cada placa o equipo donante queda guardado, con las piezas que ya se le sacaron. Va DESPUÉS de quien_pone_precio.sql.
begin;
create table if not exists public.placas_scrap (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
  modelo text not null check (length(modelo) between 2 and 120), nota text check (length(nota) <= 300),
  agotada boolean not null default false, cargada_por uuid default auth.uid(), created_at timestamptz not null default now());
create index if not exists placas_scrap_taller on public.placas_scrap(user_id, agotada);
alter table public.placas_scrap enable row level security;
revoke all on public.placas_scrap from anon, authenticated;
drop trigger if exists registrar on public.placas_scrap;
create trigger registrar after insert or update or delete on public.placas_scrap for each row execute function privado.registrar();
alter table public.entregas add column if not exists placa_id uuid references public.placas_scrap(id);
create index if not exists entregas_placa on public.entregas(placa_id);

create or replace function privado.toca_scrap() returns boolean language sql stable security definer set search_path = '' as $$ select privado.negocio() is not null and (privado.mi_operario() is not null or privado.gestiona_compras() or privado.maneja_stock()) $$;
revoke execute on function privado.toca_scrap() from public;

create or replace function public.stock_scrap() returns table(id uuid, modelo text, nota text, agotada boolean, fecha timestamptz, piezas jsonb) language sql stable security definer set search_path = '' as $$
  select p.id, p.modelo, p.nota, p.agotada, p.created_at,
    coalesce((select jsonb_agg(jsonb_build_object('pieza', e.repuesto, 'orden', r.nro_orden, 'fecha', e.created_at) order by e.created_at) from public.entregas e left join public.reparaciones r on r.id = e.reparacion_id where e.placa_id = p.id), '[]')
  from public.placas_scrap p where p.user_id = privado.negocio() and privado.toca_scrap() order by p.agotada, p.created_at desc $$;

create or replace function public.guardar_placa(p_id uuid, p_modelo text, p_nota text, p_agotada boolean) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if not privado.toca_scrap() then raise exception 'No tenés permiso para cambiar el scrap'; end if;
  if length(trim(coalesce(p_modelo,''))) < 2 then raise exception 'Elegí el modelo de la placa'; end if;
  if p_id is null then insert into public.placas_scrap(user_id, modelo, nota) values (privado.negocio(), left(trim(p_modelo),120), nullif(left(trim(p_nota),300),'')) returning id into v;
  else
    update public.placas_scrap p set modelo = left(trim(p_modelo),120), nota = nullif(left(trim(p_nota),300),''), agotada = coalesce(p_agotada,false) where p.id = p_id and p.user_id = privado.negocio() returning p.id into v;
    if v is null then raise exception 'Esa placa no existe'; end if;
  end if;
  return v;
end $$;

-- La pieza sale de una placa del stock de scrap. Si no se elige una, va a la disponible de ese modelo, y si no hay, la placa se guarda sola
drop function if exists public.usar_scrap(uuid,text,text);
create or replace function public.usar_scrap(p_reparacion uuid, p_pieza text, p_donante text, p_placa uuid default null) returns void language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones; p public.placas_scrap;
begin
  select * into r from public.reparaciones where id = p_reparacion and user_id = privado.negocio() for update;
  if not found or not (coalesce(r.operario_id = privado.mi_operario(), false) or privado.gestiona_compras()) then raise exception 'Esta orden no es tuya'; end if;
  if r.estado not in ('Diagnosticando','Presupuestado','En reparación') then raise exception 'El scrap se carga mientras se diagnostica o repara'; end if;
  if length(trim(coalesce(p_pieza,''))) < 2 or (p_placa is null and length(trim(coalesce(p_donante,''))) < 2) then raise exception 'Completá la pieza y el modelo del que salió'; end if;
  if p_placa is not null then
    select * into p from public.placas_scrap where id = p_placa and user_id = r.user_id;
    if not found then raise exception 'Esa placa no existe'; end if;
    if p.agotada then raise exception 'Esa placa está marcada como agotada'; end if;
  else
    select * into p from public.placas_scrap where user_id = r.user_id and not agotada and lower(modelo) = lower(left(trim(p_donante),120)) order by created_at limit 1;
    if not found then insert into public.placas_scrap(user_id, modelo) values (r.user_id, left(trim(p_donante),120)) returning * into p; end if;
  end if;
  insert into public.entregas(user_id, reparacion_id, repuesto, operario_id, estado, origen, donante, placa_id, cerrado_el) values (r.user_id, r.id, left(trim(p_pieza),120), r.operario_id, 'Usado', 'Scrap', p.modelo, p.id, now());
  if not r.stock_descontado then
    update public.reparaciones set stock_id = null, sin_repuesto = true, costo_pieza = 0 where id = r.id;
    delete from public.compras where reparacion_id = r.id and estado = 'Pendiente';
  end if;
end $$;
revoke execute on function public.stock_scrap(), public.guardar_placa(uuid,text,text,boolean), public.usar_scrap(uuid,text,text,uuid) from public, anon;
grant execute on function public.stock_scrap(), public.guardar_placa(uuid,text,text,boolean), public.usar_scrap(uuid,text,text,uuid) to authenticated;

-- Lo que ya se había cargado antes también pasa al stock de scrap
insert into public.placas_scrap(user_id, modelo, cargada_por, created_at) select distinct on (e.user_id, lower(e.donante)) e.user_id, e.donante, null::uuid, e.created_at from public.entregas e where e.origen = 'Scrap' and e.placa_id is null and length(e.donante) >= 2 order by e.user_id, lower(e.donante), e.created_at;
update public.entregas e set placa_id = p.id from public.placas_scrap p where e.origen = 'Scrap' and e.placa_id is null and p.user_id = e.user_id and lower(p.modelo) = lower(e.donante);
commit;
notify pgrst, 'reload schema';
