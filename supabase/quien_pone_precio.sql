-- El técnico diagnostica; el precio lo pone y lo manda quien atiende o administración. Va DESPUÉS de consulta_y_viajes.sql.
begin;
alter table public.reparaciones add column if not exists a_cotizar boolean not null default false;
create or replace function privado.pone_precios() returns boolean language sql stable security definer set search_path = '' as $$ select auth.uid() is null or coalesce(current_setting('microfix.quien', true),'') in ('Cliente','Traslado') or privado.recepcion() or privado.es_admin() $$;
revoke execute on function privado.pone_precios() from public;

create or replace function privado.cuidar_precios() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.estado <> 'Diagnosticando' then new.a_cotizar := false; end if;
  if privado.pone_precios() then return new; end if;
  if new.estado = 'Presupuestado' and old.estado <> 'Presupuestado' then raise exception 'El presupuesto lo manda quien atiende. Tocá «Diagnóstico listo».'; end if;
  if new.estado = 'Sin solución' and old.estado <> 'Sin solución' then new.precio_mo := 0; new.precio_total := 0; new.costo_pieza := 0;
  else
    new.precio_mo := old.precio_mo; new.precio_total := old.precio_total;
    -- El costo cambia solo al recibir una compra o al devolver un repuesto
    if coalesce(new.costo_pieza,0) <> 0 and not privado.gestiona_compras() then new.costo_pieza := old.costo_pieza; end if;
  end if;
  return new;
end $$;
revoke execute on function privado.cuidar_precios() from public;
drop trigger if exists aa_cuidar_precios on public.reparaciones;
create trigger aa_cuidar_precios before update on public.reparaciones for each row execute function privado.cuidar_precios();

create or replace function privado.pedir_precio() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.trabajos set fin = now(), pausa = 'Diagnóstico listo' where reparacion_id = new.id and fin is null;
  perform privado.avisar_a(new.user_id, 'recepcion', 'tarea', '💲 Falta ponerle precio', new.nro_orden || ' · ' || trim(concat_ws(' ', new.marca, new.modelo)) || ': el diagnóstico está listo', 'reps', 'orden-' || new.id || '-precio-' || to_char(now(),'YYYYMMDDHH24MI'));
  return null;
end $$;
revoke execute on function privado.pedir_precio() from public;
drop trigger if exists zz_pedir_precio on public.reparaciones;
create trigger zz_pedir_precio after update of a_cotizar on public.reparaciones for each row when (new.a_cotizar and not old.a_cotizar) execute function privado.pedir_precio();

-- Quien atiende puede mandar el presupuesto de una orden que diagnosticó otro
do $$ declare f text := pg_get_functiondef('public.reparacion_reglas()'::regprocedure); a text := 'and not (v_recepcion and old.estado = ''Presupuestado'' and new.estado = ''En reparación'')'; begin
  if position('old.a_cotizar' in f) = 0 then
    if position(a in f) = 0 then raise exception 'reparacion_reglas cambió: revisar quien_pone_precio.sql'; end if;
    execute replace(f, a, a || ' and not (v_recepcion and old.a_cotizar and new.estado in (''Presupuestado'',''En reparación''))');
  end if;
end $$;

-- Lo que se le informa al cliente sobre una pieza recuperada. Una cámara o una tapa no salen de una placa
create or replace function privado.texto_donante(p_orden uuid) returns text language sql stable security definer set search_path = '' as $$
  select case when count(*) = 0 then null else 'La reparación incluye ' || case when count(*) = 1 then 'una pieza recuperada' else 'piezas recuperadas' end || ' de ' || case when bool_or(e.repuesto ~* '(c[aá]mara|pantalla|m[oó]dulo|bater[ií]a|parlante|tapa|flex|marco|auricular)') then 'un equipo' else 'una placa' end || ' donante compatible: '
    || string_agg(case when e.repuesto ~* '^(pmic|ic)$' then upper(e.repuesto) else e.repuesto end, ', ' order by e.created_at) || '.' end from public.entregas e where e.reparacion_id = p_orden and e.origen = 'Scrap' $$;
revoke execute on function privado.texto_donante(uuid) from public;

-- El cliente no ve nada de scrap mientras se diagnostica, ni nunca el equipo donante. Con el presupuesto se le informa la pieza recuperada
create or replace function public.ver_orden(p_codigo text) returns table(nro_orden text, equipo text, falla text, estado text, ingreso date, informe text, presupuesto text, total numeric, sena numeric, condiciones text) language sql stable security definer set search_path = '' as $$
  select r.nro_orden, trim(concat_ws(' ', r.marca, r.modelo)), r.tipo, r.estado, r.fecha,
    nullif(concat_ws(E'\n\n', nullif(r.info_cliente,''), case when r.estado not in ('Ingresado','Diagnosticando') then privado.texto_donante(r.id) end), ''),
    r.presupuesto_estado, case when r.presupuesto_estado is not null then r.precio_total end, r.sena, r.condiciones
  from public.reparaciones r where length(p_codigo) = 32 and r.codigo = p_codigo $$;
notify pgrst, 'reload schema';
commit;
