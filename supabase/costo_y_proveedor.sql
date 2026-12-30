-- Costo del repuesto por proveedor y mano de obra que se calcula sola. Va DESPUÉS de stock_de_scrap.sql.
begin;
create table if not exists public.precios_proveedor (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
  proveedor text not null check (length(proveedor) between 2 and 60), tipo text not null, marca text not null, modelo text not null,
  calidad text not null default '' check (length(calidad) <= 80), costo numeric not null check (costo > 0),
  origen text not null default 'lista' check (origen in ('lista','orden')), actualizado timestamptz not null default now(),
  unique (user_id, proveedor, tipo, marca, modelo, calidad));
create index if not exists precios_proveedor_buscar on public.precios_proveedor(user_id, tipo, marca);
alter table public.precios_proveedor enable row level security;
revoke all on public.precios_proveedor from anon, authenticated;
alter table public.reparaciones add column if not exists proveedor_pieza text check (length(proveedor_pieza) <= 60);

-- Lo que cuesta ese repuesto en cada proveedor. Los que no tienen precio cargado van al final, para poder elegirlos igual
create or replace function public.costos_de(p_tipo text, p_marca text, p_modelo text) returns table(proveedor text, calidad text, costo numeric, origen text, actualizado timestamptz) language sql stable security definer set search_path = '' as $$
  with permiso as (select privado.negocio() n where privado.recepcion() or privado.es_admin() or privado.gestiona_compras()),
  hay as (select x.proveedor, x.calidad, x.costo, x.origen, x.actualizado from public.precios_proveedor x, permiso where x.user_id = permiso.n and x.tipo = p_tipo and lower(x.marca) = lower(p_marca) and privado.clave_modelo(x.modelo, false) = privado.clave_modelo(p_modelo, false))
  select t.proveedor, t.calidad, t.costo, t.origen, t.actualizado from (
    select h.*, 0 orden from hay h
    union all select v.nombre, '', null, 'lista', null, 1 from public.proveedores v, permiso where v.user_id = permiso.n and v.activo and not exists (select 1 from hay h where lower(h.proveedor) = lower(v.nombre))) t
  order by t.orden, t.costo, t.proveedor limit 60 $$;
revoke execute on function public.costos_de(text,text,text) from public, anon;
grant execute on function public.costos_de(text,text,text) to authenticated;

-- Si cambia el costo y el total queda igual, la mano de obra es la diferencia. El técnico no cambia el proveedor
create or replace function privado.calcular_mano_de_obra() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not privado.pone_precios() and not privado.gestiona_compras() then new.proveedor_pieza := old.proveedor_pieza; end if;
  if coalesce(new.costo_pieza,0) = 0 and coalesce(old.costo_pieza,0) > 0 then new.proveedor_pieza := null; end if;
  if new.costo_pieza is distinct from old.costo_pieza and new.precio_total is not distinct from old.precio_total and new.precio_mo is not distinct from old.precio_mo and coalesce(new.precio_total,0) > 0 then
    new.precio_mo := greatest(0, new.precio_total - coalesce(new.recargo,0) - coalesce(new.costo_pieza,0));
  end if;
  return new;
end $$;
revoke execute on function privado.calcular_mano_de_obra() from public;
drop trigger if exists ab_calcular_mano_de_obra on public.reparaciones;
create trigger ab_calcular_mano_de_obra before update on public.reparaciones for each row execute function privado.calcular_mano_de_obra();

-- Lo que se escribe a mano en una orden queda para la próxima vez
create or replace function privado.recordar_costo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if length(trim(coalesce(new.proveedor_pieza,''))) < 2 or coalesce(new.costo_pieza,0) <= 0 or coalesce(new.modelo,'') = '' or coalesce(new.tipo,'') = '' or new.tipo like '% + %' then return null; end if;
  if tg_op = 'UPDATE' and new.costo_pieza is not distinct from old.costo_pieza and new.proveedor_pieza is not distinct from old.proveedor_pieza then return null; end if;
  if exists (select 1 from public.precios_proveedor x where x.user_id = new.user_id and lower(x.proveedor) = lower(trim(new.proveedor_pieza)) and x.tipo = new.tipo and lower(x.marca) = lower(new.marca) and privado.clave_modelo(x.modelo, false) = privado.clave_modelo(new.modelo, false) and x.costo = new.costo_pieza) then return null; end if;
  insert into public.precios_proveedor(user_id, proveedor, tipo, marca, modelo, calidad, costo, origen) values (new.user_id, trim(new.proveedor_pieza), new.tipo, coalesce(new.marca,''), new.modelo, 'cargado a mano', new.costo_pieza, 'orden')
    on conflict (user_id, proveedor, tipo, marca, modelo, calidad) do update set costo = excluded.costo, actualizado = now();
  return null;
end $$;
revoke execute on function privado.recordar_costo() from public;
drop trigger if exists zz_recordar_costo on public.reparaciones;
create trigger zz_recordar_costo after insert or update on public.reparaciones for each row execute function privado.recordar_costo();
commit;
notify pgrst, 'reload schema';
