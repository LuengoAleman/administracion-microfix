-- MICROFIX: actualización para tablero, compras y consulta del cliente.
-- Se corre UNA vez en Supabase > SQL Editor > New query > Run, ANTES de publicar la app nueva.
-- Solo agrega cosas: no borra datos. Si se corre dos veces no pasa nada.
begin;

-- 1) Columnas nuevas
alter table public.clientes     add column if not exists dni text;
alter table public.operarios    add column if not exists area text;
alter table public.stock        add column if not exists modelos text;
alter table public.reparaciones add column if not exists cliente_dni text;
alter table public.reparaciones add column if not exists area text;
alter table public.reparaciones add column if not exists area_desde timestamptz;
alter table public.reparaciones add column if not exists fecha_entrega date;
alter table public.reparaciones add column if not exists ultima_novedad timestamptz;
alter table public.reparaciones add column if not exists stock_id uuid;
alter table public.reparaciones add column if not exists stock_descontado boolean not null default false;
alter table public.reparaciones add column if not exists sin_repuesto boolean not null default false;

-- Las órdenes viejas cuentan la demora desde el día en que se cargaron
update public.reparaciones set area_desde = coalesce(created_at, now()) where area_desde is null;
alter table public.reparaciones alter column area_desde set default now();
-- Y se reparten por área según su tipo (mismo reparto que src/config/areas.js)
update public.reparaciones set area = case
    when estado = 'Listo' then 'retiro'
    when tipo ~* 'vidrio|glass' then 'remanufactura'
    when tipo ~* 'pantalla|m[oó]dulo|display|bater[ií]a|conector|pin de carga|c[aá]mara|micr[oó]fono|auricular|parlante|tapa|bot[oó]n' then 'piezas'
    when tipo ~* 'placa|microsold|microelec|ic de|mojad|encend|se[nñ]al|flash|sistema|software|datos|fpc|cuenta' then 'microelectronica'
    else 'recepcion' end
  where area is null;

-- 2) Compras
create table if not exists public.compras (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users,
  reparacion_id uuid references public.reparaciones(id) on delete set null,
  stock_id uuid references public.stock(id) on delete set null,
  descripcion text not null,
  categoria text,
  modelo text,
  cantidad int not null default 1 check (cantidad > 0),
  estado text not null default 'Pendiente' check (estado in ('Pendiente','Pedido','Recibido')),
  created_at timestamptz not null default now()
);
alter table public.compras enable row level security;
drop policy if exists "own" on public.compras;
create policy "own" on public.compras for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 3) Reglas automáticas de cada orden
create or replace function public.reparacion_reglas() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.area_desde := now();
  elsif new.area is distinct from old.area and old.area is not null then
    new.area_desde := now();
  end if;
  if new.estado = 'Entregado' then
    new.fecha_entrega := coalesce(new.fecha_entrega, (now() at time zone 'America/Argentina/Buenos_Aires')::date);
  else
    new.fecha_entrega := null;
  end if;
  -- El repuesto reservado se descuenta una sola vez, al quedar lista la reparación
  if new.estado in ('Listo','Entregado') and new.stock_id is not null and not new.stock_descontado then
    update public.stock set cantidad = greatest(coalesce(cantidad,0) - 1, 0) where id = new.stock_id;
    new.stock_descontado := true;
  end if;
  return new;
end $$;

-- Las órdenes que ya estaban entregadas no tienen fecha de entrega: se usa la de ingreso
update public.reparaciones set fecha_entrega = fecha where estado = 'Entregado' and fecha_entrega is null;

drop trigger if exists reparacion_reglas on public.reparaciones;
create trigger reparacion_reglas before insert or update on public.reparaciones
  for each row execute function public.reparacion_reglas();

-- 4) Recibir una compra: suma al stock y reserva el repuesto para su orden
create or replace function public.recibir_compra(p_id uuid, p_costo numeric default null) returns void
language plpgsql security invoker set search_path = '' as $$
declare c public.compras; s uuid;
begin
  select * into c from public.compras where id = p_id and estado <> 'Recibido' for update;
  if not found then raise exception 'La compra no existe o ya fue recibida'; end if;
  s := c.stock_id;
  if s is null then
    insert into public.stock(user_id, nombre, categoria, modelos, cantidad, minimo, costo_unitario)
    values (c.user_id, c.descripcion, c.categoria, c.modelo, c.cantidad, 0, coalesce(p_costo,0)) returning id into s;
  else
    update public.stock set cantidad = coalesce(cantidad,0) + c.cantidad, costo_unitario = coalesce(p_costo, costo_unitario) where id = s;
  end if;
  update public.compras set estado = 'Recibido', stock_id = s where id = c.id;
  update public.reparaciones set stock_id = s
    where id = c.reparacion_id and stock_id is null and not stock_descontado and not sin_repuesto;
end $$;
revoke execute on function public.recibir_compra(uuid, numeric) from public, anon;
grant execute on function public.recibir_compra(uuid, numeric) to authenticated;

-- 5) Consulta pública del cliente (por DNI o número de orden).
-- Devuelve lo mínimo: ni nombre, ni teléfono, ni precio, ni notas.
create table if not exists public.consultas_publicas (ip text, momento timestamptz not null default now());
create index if not exists consultas_publicas_momento on public.consultas_publicas(momento);
alter table public.consultas_publicas enable row level security; -- sin permisos: nadie la lee desde afuera

create or replace function public.consultar_estado(p_dato text)
returns table (nro_orden text, equipo text, estado text, ingreso date)
language plpgsql security definer set search_path = '' as $$
declare
  d text := left(regexp_replace(coalesce(p_dato,''), '\D', '', 'g'), 12);
  v_ip text := coalesce(split_part(nullif(current_setting('request.headers', true),'')::json->>'x-forwarded-for', ',', 1), '?');
begin
  delete from public.consultas_publicas where momento < now() - interval '1 day';
  if (select count(*) from public.consultas_publicas q where q.ip = v_ip and q.momento > now() - interval '10 minutes') >= 15 then
    raise exception 'Demasiadas consultas. Probá de nuevo en unos minutos.';
  end if;
  insert into public.consultas_publicas(ip) values (v_ip);
  if d = '' then return; end if;
  return query
    select r.nro_orden, trim(concat_ws(' ', r.marca, r.modelo)), r.estado, r.fecha
    from public.reparaciones r left join public.clientes c on c.id = r.cliente_id
    where case when length(d) >= 7
      then d in (regexp_replace(coalesce(r.cliente_dni,''), '\D', '', 'g'), regexp_replace(coalesce(c.dni,''), '\D', '', 'g'))
      else ltrim(regexp_replace(coalesce(r.nro_orden,''), '\D', '', 'g'), '0') = ltrim(d, '0') and ltrim(d,'0') <> ''
    end
    order by r.created_at desc limit 5;
end $$;
revoke execute on function public.consultar_estado(text) from public;
grant execute on function public.consultar_estado(text) to anon, authenticated;

commit;
notify pgrst, 'reload schema';
