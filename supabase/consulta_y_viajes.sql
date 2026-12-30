-- La consulta pública muestra solo órdenes del taller de esa página, y recibir una compra cierra su viaje. Va DESPUÉS de novedades_al_trabajar.sql.
begin;
create or replace function public.consultar_estado(p_dato text) returns table (nro_orden text, equipo text, estado text, ingreso date) language plpgsql security definer set search_path = '' as $$
declare
  d text := left(regexp_replace(coalesce(p_dato,''), '\D', '', 'g'), 12);
  h json := nullif(current_setting('request.headers', true),'')::json;
  v_ip text := coalesce(h->>'cf-connecting-ip', trim(split_part(h->>'x-forwarded-for', ',', -1)), '?');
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
    where r.user_id = privado.negocio_publico() and case when length(d) >= 7
      then d in (regexp_replace(coalesce(r.cliente_dni,''), '\D', '', 'g'), regexp_replace(coalesce(c.dni,''), '\D', '', 'g'))
      else ltrim(regexp_replace(coalesce(r.nro_orden,''), '\D', '', 'g'), '0') = ltrim(d, '0') and ltrim(d,'0') <> ''
    end
    order by r.created_at desc limit 5;
end $$;

-- El repuesto ya llegó: nadie tiene que salir a buscarlo
create or replace function privado.viaje_de_compra() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.viajes set estado = 'Cancelado', nota = case when new.estado = 'Recibido' then 'El repuesto ya llegó al local' else 'Se canceló la compra' end
    where compra_id = new.id and tipo = 'compra' and estado in ('Pendiente','En camino');
  return null;
end $$;
revoke execute on function privado.viaje_de_compra() from public;
drop trigger if exists viaje_de_compra on public.compras;
create trigger viaje_de_compra after update of estado on public.compras for each row when (new.estado in ('Recibido','Cancelada') and old.estado is distinct from new.estado) execute function privado.viaje_de_compra();
notify pgrst, 'reload schema';
commit;
