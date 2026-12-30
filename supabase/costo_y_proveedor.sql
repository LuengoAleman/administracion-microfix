-- Costo del repuesto por proveedor y mano de obra que se calcula sola. Va DESPUÉS de stock_de_scrap.sql.
begin;
create table if not exists public.precios_proveedor (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
  proveedor text not null check (length(proveedor) between 2 and 60), tipo text not null, marca text not null, modelo text not null,
  calidad text not null default '' check (length(calidad) <= 80), costo numeric not null check (costo > 0),
  origen text not null default 'lista' check (origen in ('lista','orden')), actualizado timestamptz not null default now(),
  claves text[] not null default '{}');
create index if not exists precios_proveedor_buscar on public.precios_proveedor(user_id, tipo);
alter table public.precios_proveedor enable row level security;
revoke all on public.precios_proveedor from anon, authenticated;
alter table public.reparaciones add column if not exists proveedor_pieza text check (length(proveedor_pieza) <= 60);
-- Qué versión se eligió: OLED, incell (LCD), con marco... La ve el técnico, para no mezclar repuestos
alter table public.reparaciones add column if not exists calidad_pieza text check (length(calidad_pieza) <= 100);

-- Los proveedores escriben «A21S / A02 / A12» o «REDMI NOTE 12 / 12 PRO»: se separa en un nombre corto por modelo
create or replace function privado.clave_repuesto(t text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(privado.clave_modelo(regexp_replace(lower(coalesce(t,'')), '\y(zte|blade|lg|tcl|alcatel|huawei|honor|infinix|tecno|realme|noblex|oppo)\y', '', 'g'), false), '^(iphone|moto)', '') $$;
create or replace function privado.claves_de_lista(p_marca text, p_modelo text) returns text[] language plpgsql immutable set search_path = '' as $$
declare l text[]; x text; p text; pre text; c text; i int := 0; sal text[] := '{}';
begin
  l := regexp_split_to_array(regexp_replace(regexp_replace(lower(coalesce(p_modelo,'')), '\([^)]*\)|oferta línea pro', ' ', 'g'), '\y4g/5g\y', '', 'g'), '\s*/\s*|,');
  p := trim(l[1]); pre := case when p ~ '\d' then trim(coalesce(substring(p from '^((?:[^\d\s]+\s+)*)\S*\d'),'')) else '' end;
  foreach x in array l loop
    i := i + 1; x := trim(x); continue when x = '';
    if lower(p_marca) = 'xiaomi' and (i > 1 or x ~ '^note') and x ~ '^(note|a\d)' then x := 'redmi ' || x;
    elsif lower(p_marca) = 'xiaomi' and i > 1 and x ~ '^[xmfc]\d' then x := 'poco ' || x;
    elsif i > 1 and x !~ '\d' and x !~ '^(moto )?one' then x := p || ' ' || x;
    elsif i > 1 and x ~ '^\d' then x := pre || ' ' || x; end if;
    c := privado.clave_repuesto(x);
    if c <> '' and not c = any(sal) then sal := sal || c; end if;
  end loop;
  return sal;
end $$;
create or replace function privado.poner_claves() returns trigger language plpgsql security definer set search_path = '' as $$ begin new.claves := privado.claves_de_lista(new.marca, new.modelo); return new; end $$;
revoke execute on function privado.clave_repuesto(text), privado.claves_de_lista(text,text), privado.poner_claves() from public;
drop trigger if exists poner_claves on public.precios_proveedor;
create trigger poner_claves before insert or update on public.precios_proveedor for each row execute function privado.poner_claves();

-- Precios de ese repuesto. La lista agrupa marcas («Alcatel y TCL»); un iPhone es Apple
create or replace function privado.precios_de(p_neg uuid, p_tipo text, p_marca text, p_modelo text) returns setof public.precios_proveedor language sql stable security definer set search_path = '' as $$
  select x.* from public.precios_proveedor x where x.user_id = p_neg and x.tipo = p_tipo and privado.clave_repuesto(p_modelo) = any(x.claves)
    and (coalesce(p_marca,'') = '' or x.marca = 'Otras marcas' or position(lower(p_marca) in lower(case x.marca when 'iPhone' then 'Apple' else x.marca end)) > 0) $$;
revoke execute on function privado.precios_de(uuid,text,text,text) from public;

-- Lo que cuesta ese repuesto en cada proveedor. Los que no tienen precio cargado van al final, para poder elegirlos igual
drop function if exists public.costos_de(text,text,text);
create function public.costos_de(p_tipo text, p_marca text, p_modelo text) returns table(proveedor text, calidad text, costo numeric, origen text, actualizado timestamptz, modelo text) language sql stable security definer set search_path = '' as $$
  with permiso as (select privado.negocio() n where privado.recepcion() or privado.es_admin() or privado.gestiona_compras()),
  hay as (select x.* from permiso, privado.precios_de(permiso.n, p_tipo, p_marca, p_modelo) x)
  select t.proveedor, t.calidad, t.costo, t.origen, t.actualizado, t.modelo from (
    select h.proveedor, h.calidad, h.costo, h.origen, h.actualizado, h.modelo, 0 orden from hay h
    union all select v.nombre, '', null, 'lista', null, null, 1 from public.proveedores v, permiso where v.user_id = permiso.n and v.activo and not exists (select 1 from hay h where lower(h.proveedor) = lower(v.nombre))) t
  order by t.orden, t.costo, t.proveedor limit 60 $$;
revoke execute on function public.costos_de(text,text,text) from public, anon;
grant execute on function public.costos_de(text,text,text) to authenticated;

-- Si cambia el costo y el total queda igual, la mano de obra es la diferencia. El técnico no cambia el proveedor
create or replace function privado.calcular_mano_de_obra() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not privado.pone_precios() and not privado.gestiona_compras() then new.proveedor_pieza := old.proveedor_pieza; new.calidad_pieza := old.calidad_pieza; end if;
  if coalesce(new.costo_pieza,0) = 0 and coalesce(old.costo_pieza,0) > 0 then new.proveedor_pieza := null; new.calidad_pieza := null; end if;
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
  if tg_op = 'UPDATE' and new.costo_pieza is not distinct from old.costo_pieza and new.proveedor_pieza is not distinct from old.proveedor_pieza and new.calidad_pieza is not distinct from old.calidad_pieza then return null; end if;
  if exists (select 1 from privado.precios_de(new.user_id, new.tipo, new.marca, new.modelo) x where lower(x.proveedor) = lower(trim(new.proveedor_pieza)) and x.costo = new.costo_pieza) then return null; end if;
  delete from public.precios_proveedor x where x.user_id = new.user_id and x.origen = 'orden' and x.tipo = new.tipo and lower(x.proveedor) = lower(trim(new.proveedor_pieza)) and x.calidad = left(concat_ws(' · ', nullif(new.calidad_pieza,''), 'a mano'),80) and x.id in (select y.id from privado.precios_de(new.user_id, new.tipo, new.marca, new.modelo) y);
  insert into public.precios_proveedor(user_id, proveedor, tipo, marca, modelo, calidad, costo, origen) values (new.user_id, trim(new.proveedor_pieza), new.tipo, coalesce(new.marca,''), new.modelo, left(concat_ws(' · ', nullif(new.calidad_pieza,''), 'a mano'),80), new.costo_pieza, 'orden');
  return null;
end $$;
revoke execute on function privado.recordar_costo() from public;
drop trigger if exists zz_recordar_costo on public.reparaciones;
create trigger zz_recordar_costo after insert or update on public.reparaciones for each row execute function privado.recordar_costo();
-- Carga una lista: @proveedor|tipo|marca, #calidad y «MODELO=costo;...». Reemplaza la anterior de ese proveedor, tipo y marca.
-- Las listas de costos NO van en el repositorio, que es público: se cargan directo en la base
create or replace function privado.cargar_lista(p_neg uuid, p_fecha timestamptz, p_texto text) returns int language plpgsql security definer set search_path = '' as $$
declare r text; h text[]; cal text := ''; v text; n int := 0;
begin
  foreach r in array string_to_array(p_texto, E'\n') loop
    continue when trim(r) = '';
    if left(r,1) = '@' then h := string_to_array(substr(r,2),'|'); cal := '';
      delete from public.precios_proveedor where user_id = p_neg and origen = 'lista' and proveedor = h[1] and tipo = h[2] and marca = h[3];
    elsif left(r,1) = '#' then cal := substr(r,2);
    else foreach v in array string_to_array(r,';') loop
      insert into public.precios_proveedor(user_id,proveedor,tipo,marca,modelo,calidad,costo,actualizado) values (p_neg,h[1],h[2],h[3],split_part(v,'=',1),cal,split_part(v,'=',2)::numeric,p_fecha); n := n + 1; end loop;
    end if;
  end loop;
  return n;
end $$;
revoke execute on function privado.cargar_lista(uuid,timestamptz,text) from public;
-- El cliente ve la marca y la calidad de lo que se le instala. Nunca el proveedor, el costo ni los datos técnicos del taller
create or replace function privado.repuesto_cliente(p_tipo text, p_calidad text) returns text language sql immutable set search_path = '' as $$
  select 'Repuesto que se instala: ' || case p_tipo when 'Cambio de pantalla' then 'pantalla ' when 'Batería' then 'batería ' else '' end || c || '.'
  from (select trim(regexp_replace(coalesce(p_calidad,''), '\s*\((sin )?ic removible\)|\s*·\s*(con|sin) marco', '', 'gi')) c) x where c <> '' $$;
revoke execute on function privado.repuesto_cliente(text,text) from public;
create or replace function public.ver_orden(p_codigo text) returns table(nro_orden text, equipo text, falla text, estado text, ingreso date, informe text, presupuesto text, total numeric, sena numeric, condiciones text) language sql stable security definer set search_path = '' as $$
  select r.nro_orden, trim(concat_ws(' ', r.marca, r.modelo)), r.tipo, r.estado, r.fecha,
    nullif(concat_ws(E'\n\n', nullif(r.info_cliente,''), case when r.estado not in ('Ingresado','Diagnosticando') then privado.repuesto_cliente(r.tipo, r.calidad_pieza) end, case when r.estado not in ('Ingresado','Diagnosticando') then privado.texto_donante(r.id) end), ''),
    r.presupuesto_estado, case when r.presupuesto_estado is not null then r.precio_total end, r.sena, r.condiciones
  from public.reparaciones r where length(p_codigo) = 32 and r.codigo = p_codigo $$;
commit;
notify pgrst, 'reload schema';
