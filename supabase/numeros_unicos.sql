-- Números repetidos: conserva el del gerente (y el más viejo); los demás siguen la numeración.
with x as (
  select r.id, r.nro_orden, row_number() over (partition by r.nro_orden order by (r.creado_por = r.user_id) desc, r.created_at, r.id) n
  from public.reparaciones r where r.nro_orden ~ '^ORD-\d+$'
), m as (select max(substring(nro_orden from 5)::int) t from x),
nuevos as (select x.id, x.nro_orden viejo, 'ORD-' || lpad((m.t + row_number() over (order by r.created_at, r.id))::text, 4, '0') nuevo
  from x join public.reparaciones r on r.id = x.id cross join m where x.n > 1)
update public.reparaciones r set nro_orden = n.nuevo, notas = concat_ws(E'\n', nullif(r.notas,''), 'Nº anterior: ' || n.viejo)
from nuevos n where n.id = r.id;
create unique index reparaciones_nro_unico on public.reparaciones(user_id, nro_orden);
