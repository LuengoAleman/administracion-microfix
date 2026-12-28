-- Datos de la empresa (logo, facturación, redes y pagos), cómo llega cada equipo y la orden en PDF para el cliente
begin;
alter table public.negocio
  add column if not exists logo text check (logo is null or (logo ~ '^data:image/(png|jpeg);base64,[A-Za-z0-9+/=]+$' and length(logo) <= 250000)),
  add column if not exists email text, add column if not exists web text, add column if not exists facebook text, add column if not exists tiktok text,
  add column if not exists condicion_iva text,
  add column if not exists link_sena text check (link_sena ~ '^https://[^\s"<>]+$'), add column if not exists link_pago text check (link_pago ~ '^https://[^\s"<>]+$');
alter table public.reparaciones add column if not exists estado_equipo text check (length(estado_equipo) <= 600);

-- Cómo llegó el equipo lo anota recepción; el técnico lo ve pero no lo cambia
create or replace function privado.cuidar_estado_equipo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.estado_equipo is distinct from old.estado_equipo and auth.uid() is not null and not privado.recepcion() and not privado.es_admin() then new.estado_equipo := old.estado_equipo; end if;
  return new;
end $$;
revoke execute on function privado.cuidar_estado_equipo() from public;
drop trigger if exists cuidar_estado_equipo on public.reparaciones;
create trigger cuidar_estado_equipo before update on public.reparaciones for each row execute function privado.cuidar_estado_equipo();

create or replace function public.taller_publico() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('slug', n.slug, 'nombre', coalesce(n.nombre,'Microfix'), 'modulos', n.modulos, 'telefono', n.telefono, 'instagram', n.instagram, 'principal', x.id = privado.principal(),
    'logo', n.logo, 'direccion', n.direccion, 'horario', n.horario, 'email', n.email, 'web', n.web, 'facebook', n.facebook, 'tiktok', n.tiktok, 'link_sena', n.link_sena)
  from (select privado.negocio_publico() id) x left join public.negocio n on n.user_id = x.id where x.id is not null $$;

-- Con el link personal: la misma orden que se imprime. El DNI y el celular van tapados. Los datos de pago, solo si ya está para retirar
create or replace function public.orden_cliente(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'orden', jsonb_build_object('codigo', r.codigo, 'nro_orden', r.nro_orden, 'fecha', r.fecha, 'cliente_nombre', r.cliente_nombre,
      'cliente_dni', case when length(regexp_replace(coalesce(r.cliente_dni,''),'\D','','g')) > 5 then '*****' || right(regexp_replace(r.cliente_dni,'\D','','g'),3) end,
      'cliente_tel', case when length(regexp_replace(coalesce(r.cliente_tel,''),'\D','','g')) > 7 then '*****' || right(regexp_replace(r.cliente_tel,'\D','','g'),4) end,
      'marca', r.marca, 'modelo', r.modelo, 'imei', r.imei, 'tipo', r.tipo, 'descripcion', r.descripcion, 'accesorios', r.accesorios, 'estado_equipo', r.estado_equipo, 'condiciones', r.condiciones,
      'precio_total', case when r.estado <> 'Diagnosticando' then r.precio_total end, 'sena', r.sena),
    'fotos', coalesce((select jsonb_agg(jsonb_build_object('cara', f.cara, 'marcas', f.marcas) order by f.created_at) from public.fotos f where f.reparacion_id = r.id and f.momento = 'ingreso'), '[]'),
    'negocio', (select jsonb_build_object('nombre', n.nombre, 'logo', n.logo, 'direccion', n.direccion, 'telefono', n.telefono, 'horario', n.horario, 'condiciones', n.condiciones, 'email', n.email, 'web', n.web, 'instagram', n.instagram,
      'facebook', n.facebook, 'tiktok', n.tiktok, 'titular_legal', n.titular_legal, 'cuit', n.cuit, 'condicion_iva', n.condicion_iva) from public.negocio n where n.user_id = r.user_id),
    'pago', case when r.estado in ('Listo para retirar','Cliente notificado') and not r.sin_reparacion and r.precio_total > s.pagado then jsonb_build_object('saldo', r.precio_total - s.pagado,
      'alias', (select a.alias_pago from public.agenda a where a.user_id = r.user_id), 'titular', (select a.titular from public.agenda a where a.user_id = r.user_id), 'link', (select n.link_pago from public.negocio n where n.user_id = r.user_id)) end)
  from public.reparaciones r cross join lateral (select coalesce(sum(case when c.tipo = 'Ingreso' then c.monto else -c.monto end), 0) pagado from public.cobros c where c.reparacion_id = r.id and c.anulado is null) s
  where length(p_codigo) = 32 and r.codigo = p_codigo $$;
revoke execute on function public.orden_cliente(text) from public;
grant execute on function public.orden_cliente(text) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
