-- Colores de cada taller y fotos de ingreso en el PDF del cliente. Va DESPUÉS de respaldos.sql.
begin;
alter table public.negocio add column if not exists tema jsonb;
alter table public.negocio drop constraint if exists negocio_tema_check;
alter table public.negocio add constraint negocio_tema_check check (tema is null or coalesce(tema->>'principal' ~ '^#[0-9a-f]{6}$' and tema->>'fondo' in ('noche','negro','grafito') and length(tema::text) < 120, false));

create or replace function public.taller_publico() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('slug', n.slug, 'nombre', coalesce(n.nombre,'Microfix'), 'modulos', n.modulos, 'telefono', n.telefono, 'instagram', n.instagram, 'principal', x.id = privado.principal(), 'tema', n.tema,
    'logo', n.logo, 'direccion', n.direccion, 'horario', n.horario, 'email', n.email, 'web', n.web, 'facebook', n.facebook, 'tiktok', n.tiktok, 'link_sena', n.link_sena)
  from (select privado.negocio_publico() id) x left join public.negocio n on n.user_id = x.id where x.id is not null $$;

-- El PDF que baja el cliente sale igual que el del mostrador: se le suman los colores del taller de esa orden
create or replace function public.tema_orden(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select n.tema from public.reparaciones r join public.negocio n on n.user_id = r.user_id where length(p_codigo) = 32 and r.codigo = p_codigo $$;
revoke execute on function public.tema_orden(text) from public;
grant execute on function public.tema_orden(text) to anon, authenticated;

-- Solo la usa la función del servidor, que arma los enlaces que vencen
create or replace function public.fotos_orden(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('cara', x.cara, 'marcas', x.marcas, 'ruta', x.ruta, 'deposito', x.deposito) order by x.cara desc nulls last, x.created_at), '[]')
  from (select f.* from public.fotos f join public.reparaciones r on r.id = f.reparacion_id where length(p_codigo) = 32 and r.codigo = p_codigo and f.momento = 'ingreso' order by f.created_at limit 4) x $$;
revoke execute on function public.fotos_orden(text) from public, anon, authenticated;
grant execute on function public.fotos_orden(text) to service_role;
notify pgrst, 'reload schema';
commit;
