-- MICROFIX: el cliente registrado ve cuánto sale con su DNI y su celular. Va DESPUÉS de fotos_y_compras.sql.
begin;
create or replace function public.mis_ordenes(p_dni text, p_telefono text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  d text := left(regexp_replace(coalesce(p_dni,''), '\D', '', 'g'), 12); t text := right(regexp_replace(coalesce(p_telefono,''), '\D', '', 'g'), 8);
  h json := nullif(current_setting('request.headers', true),'')::json;
  v_ip text := 'precio ' || coalesce(h->>'cf-connecting-ip', trim(split_part(h->>'x-forwarded-for', ',', -1)), '?'); v_dni text := 'precio dni ' || md5(d); v jsonb;
begin
  delete from public.consultas_publicas where momento < now() - interval '1 day';
  if (select count(*) from public.consultas_publicas q where q.ip = v_ip and q.momento > now() - interval '30 minutes') >= 10
    or (select count(*) from public.consultas_publicas q where q.ip = v_dni and q.momento > now() - interval '30 minutes') >= 10 then
    return jsonb_build_object('error', 'intentos'); end if;
  insert into public.consultas_publicas(ip) values (v_ip), (v_dni);
  if length(d) < 7 or length(t) < 8 then return jsonb_build_object('error', 'datos'); end if;
  select jsonb_agg(x order by x.orden desc) into v from (
    select r.codigo, r.nro_orden, trim(concat_ws(' ', r.marca, r.modelo)) equipo, r.tipo, r.estado, r.fecha ingreso, r.presupuesto_estado presupuesto, r.irreparable, r.sin_reparacion,
      nullif(r.precio_total, 0) total, coalesce(nullif((select sum(case when b.tipo = 'Ingreso' then b.monto else -b.monto end) from public.cobros b where b.reparacion_id = r.id and b.anulado is null), 0), r.sena, 0) pagado, r.created_at orden
    from public.reparaciones r left join public.clientes c on c.id = r.cliente_id
    where r.user_id = privado.negocio_publico()
      and d in (regexp_replace(coalesce(r.cliente_dni,''), '\D', '', 'g'), regexp_replace(coalesce(c.dni,''), '\D', '', 'g'))
      and t in (right(regexp_replace(coalesce(r.cliente_tel,''), '\D', '', 'g'), 8), right(regexp_replace(coalesce(c.telefono,''), '\D', '', 'g'), 8))
    order by r.created_at desc limit 5) x;
  return case when v is null then jsonb_build_object('error', 'datos') else jsonb_build_object('ordenes', v) end;
end $$;
revoke execute on function public.mis_ordenes(text, text) from public;
grant execute on function public.mis_ordenes(text, text) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
