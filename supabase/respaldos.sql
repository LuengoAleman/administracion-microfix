-- Copia diaria dentro de la base. Va al final, DESPUÉS de traslados.sql.
-- Cuida de borrados y errores de uso. NO reemplaza una copia afuera: si se pierde el proyecto entero, se pierde también.
begin;
create schema if not exists respaldos;
revoke all on schema respaldos from public, anon, authenticated;
create table if not exists respaldos.copias (id bigint generated always as identity primary key, fecha date not null, tabla text not null, filas int not null, huella text not null, datos jsonb not null, creada timestamptz not null default now(), unique (fecha, tabla));
alter table respaldos.copias enable row level security;
revoke all on respaldos.copias from public, anon, authenticated;
create or replace function privado.respaldar() returns int language plpgsql security definer set search_path = '' as $$
declare t text; d jsonb; n int; antes int; hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date; total int := 0;
begin
  -- Afuera quedan los registros técnicos: límites de consultas y teléfonos que reciben avisos
  for t in select c.relname from pg_catalog.pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname not in ('consultas_publicas','dispositivos','usos_ia','avisos') order by 1 loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''), count(*) from public.%I x', t) into d, n;
    if t in ('reparaciones','clientes','cobros') then
      select c.filas into antes from respaldos.copias c where c.tabla = t and c.fecha < hoy order by c.fecha desc limit 1;
      if n < antes then perform privado.avisar_a(privado.principal(), 'administrar', 'urgente', '⚠️ Hay menos datos que ayer', t || ': había ' || antes || ' y ahora hay ' || n || '. La copia de ayer está guardada.', 'dashboard', 'respaldo-' || t || '-' || hoy); end if;
    end if;
    insert into respaldos.copias(fecha, tabla, filas, huella, datos) values (hoy, t, n, md5(d::text), d) on conflict (fecha, tabla) do update set filas = excluded.filas, huella = excluded.huella, datos = excluded.datos, creada = now();
    total := total + n;
  end loop;
  insert into respaldos.copias(fecha, tabla, filas, huella, datos) select hoy, 'cuentas', count(*), md5(coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email))::text, '')), coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email)), '[]') from auth.users u
    on conflict (fecha, tabla) do update set filas = excluded.filas, huella = excluded.huella, datos = excluded.datos, creada = now();
  -- Se guardan 14 días y la primera copia de cada mes durante 6 meses
  delete from respaldos.copias c where c.fecha < hoy - 14 and (c.fecha < hoy - 186 or c.fecha <> (select min(m.fecha) from respaldos.copias m where date_trunc('month', m.fecha) = date_trunc('month', c.fecha)));
  return total;
end $$;
revoke execute on function privado.respaldar() from public, anon, authenticated;
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('copia-diaria', '30 6,20 * * *', 'select privado.respaldar()'); end if; end $$;
commit;
-- Para mirar una copia: select fecha, tabla, filas from respaldos.copias order by fecha desc, tabla;
-- Para recuperar lo que falte de una tabla (no pisa lo que existe):
--   insert into public.clientes select x.* from respaldos.copias c, jsonb_populate_recordset(null::public.clientes, c.datos) x where c.tabla = 'clientes' and c.fecha = '2026-12-28' on conflict (id) do nothing;
