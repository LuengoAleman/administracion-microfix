-- MICROFIX: descuento para clientes del gremio. Va DESPUÉS de versiones.sql.
begin;
alter table public.agenda add column if not exists gremio_descuento numeric not null default 0 check (gremio_descuento between 0 and 90);
update public.agenda set gremio_descuento = 30 where user_id = privado.principal() and gremio_descuento = 0;
-- La orden recuerda si era del gremio cuando entró
alter table public.reparaciones add column if not exists gremio boolean not null default false;
create or replace function privado.orden_gremio() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.cliente_id is distinct from old.cliente_id then
    new.gremio := coalesce((select c.tipo = 'gremio' from public.clientes c where c.id = new.cliente_id and c.user_id = new.user_id), false);
  else new.gremio := old.gremio; end if;
  return new;
end $$;
drop trigger if exists zz_orden_gremio on public.reparaciones;
create trigger zz_orden_gremio before insert or update on public.reparaciones for each row execute function privado.orden_gremio();
-- Un turno del gremio ya nace con su precio. Se redondea a $100
create or replace function privado.precio_en_turno() returns trigger language plpgsql security definer set search_path = '' as $$
declare l public.precios; d numeric;
begin
  if new.guardia or (tg_op = 'UPDATE' and (new.marca, new.modelo) is not distinct from (old.marca, old.modelo)) then return new; end if;
  l := privado.precio_de(new.user_id, new.tipo, new.marca, new.modelo);
  new.precio_inicial := coalesce(case when new.detalle like '%Calidad superior%' then l.precio_mejor end, l.precio, (select s.precio_inicial from public.servicios s where s.id = new.servicio_id));
  select a.gremio_descuento into d from public.clientes c join public.agenda a on a.user_id = c.user_id where c.id = new.cliente_id and c.user_id = new.user_id and c.tipo = 'gremio';
  if d > 0 then new.precio_inicial := round(new.precio_inicial * (1 - d / 100), -2); end if;
  return new;
end $$;
create or replace function public.mi_guia() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('tecnico', a.nivel_tecnico, 'admin', a.nivel_admin, 'hechos', privado.hechos(a.dueno_id, coalesce(nullif(a.nombre,''), a.email)),
    'version', coalesce(n.version, 4), 'modulos', n.modulos, 'taller', n.nombre, 'slug', n.slug, 'plataforma', privado.es_plataforma(), 'principal', a.dueno_id = privado.principal(),
    'gremio_descuento', coalesce((select g.gremio_descuento from public.agenda g where g.user_id = a.dueno_id), 0))
  from privado.acceso() a left join public.negocio n on n.user_id = a.dueno_id where a.id is not null $$;
revoke execute on function privado.orden_gremio() from public;
notify pgrst, 'reload schema';
commit;
