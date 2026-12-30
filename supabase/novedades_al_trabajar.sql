-- Al pausar se cuenta cómo quedó, para terminar hace falta diagnóstico y foto, y gerencia puede tomar el tiempo. Va DESPUÉS de recepcion_guiada.sql.
begin;
-- Trabaja en una orden quien la tiene asignada, o administración cuando interviene. El tiempo queda a nombre de quien lo hizo
create or replace function privado.trabaja_en(p_orden uuid) returns public.reparaciones language sql stable security definer set search_path = '' as $$
  select r.* from public.reparaciones r where r.id = p_orden and r.user_id = privado.negocio() and privado.mi_operario() is not null and (r.operario_id = privado.mi_operario() or privado.es_admin()) $$;
revoke execute on function privado.trabaja_en(uuid) from public;

create or replace function public.empezar_trabajo(p_orden uuid, p_estimado int) returns public.trabajos language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones; o uuid := privado.mi_operario(); t public.trabajos;
begin
  r := privado.trabaja_en(p_orden);
  if r.id is null then raise exception 'Esa orden no está asignada a vos.'; end if;
  if r.estado not in ('Ingresado','Diagnosticando','En reparación') then raise exception 'Este equipo no está para trabajar ahora.'; end if;
  select * into t from public.trabajos where operario_id = o and fin is null for update;
  if t.reparacion_id = r.id then return t; end if;
  if t.id is not null then raise exception 'Primero pausá % y contá cómo quedó.', coalesce((select x.nro_orden from public.reparaciones x where x.id = t.reparacion_id), 'el otro equipo'); end if;
  insert into public.trabajos(user_id, reparacion_id, operario_id, estimado) values (r.user_id, r.id, o, least(2880, greatest(5, coalesce(p_estimado, 60)))) returning * into t;
  return t;
end $$;

create or replace function public.pausar_con_novedad(p_novedad text, p_falta text default null) returns void language plpgsql security definer set search_path = '' as $$
declare t public.trabajos; n text := trim(coalesce(p_novedad,'')); f text := trim(coalesce(p_falta,''));
begin
  if length(n) < 5 then raise exception 'Contá qué encontraste o qué hiciste antes de pausar.'; end if;
  update public.trabajos set fin = now(), pausa = left(n, 120) where operario_id = privado.mi_operario() and user_id = privado.negocio() and fin is null returning * into t;
  if t.id is null then raise exception 'No hay ningún cronómetro en marcha.'; end if;
  insert into public.avances(user_id, reparacion_id, operario_id, quien, tipo, texto)
    values (t.user_id, t.reparacion_id, t.operario_id, privado.mi_nombre(), 'nota', left(n || case when f <> '' then ' · Falta: ' || f else '' end, 500));
end $$;
revoke execute on function public.pausar_con_novedad(text, text) from public, anon;
grant execute on function public.pausar_con_novedad(text, text) to authenticated;
-- Una pestaña vieja no puede pausar sin contar la novedad
create or replace function public.pausar_trabajo(p_motivo text) returns void language plpgsql security definer set search_path = '' as $$
begin raise exception 'Actualizá la página: ahora, al pausar, se anota cómo quedó el equipo.'; end $$;

create or replace function public.anotar_avance(p_orden uuid, p_tipo text, p_texto text, p_mas int default 0) returns void language plpgsql security definer set search_path = '' as $$
declare r public.reparaciones; o uuid := privado.mi_operario(); x text := left(trim(coalesce(p_texto,'')),500);
begin
  r := privado.trabaja_en(p_orden);
  if r.id is null then raise exception 'Esa orden no está asignada a vos.'; end if;
  if p_tipo = 'paso' and exists (select 1 from public.avances where reparacion_id = r.id and tipo = 'paso' and texto = x) then delete from public.avances where reparacion_id = r.id and tipo = 'paso' and texto = x;
  else insert into public.avances(user_id, reparacion_id, operario_id, quien, tipo, texto) values (r.user_id, r.id, o, privado.mi_nombre(), p_tipo, x); end if;
  update public.trabajos set ultima = now(), estimado = least(2880, estimado + least(480, greatest(0, coalesce(p_mas,0)))) where operario_id = o and reparacion_id = r.id and fin is null;
  if p_tipo = 'trabado' then perform privado.avisar_a(r.user_id, 'general', 'tarea', privado.mi_nombre() || ' necesita ayuda', r.nro_orden || ' · ' || coalesce(r.modelo,'') || ': ' || x, 'dashboard', 'trabado-' || r.id || '-' || to_char(now(),'YYYYMMDDHH24')); end if;
end $$;

-- Reparado o irreparable: siempre con diagnóstico y al menos una foto del trabajo
create or replace function privado.exigir_informe() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or new.estado is not distinct from old.estado or new.estado not in ('Listo','Sin solución') or old.estado not in ('Ingresado','Diagnosticando','Presupuestado','En reparación') then return new; end if;
  if length(trim(coalesce(new.diagnostico,''))) < 10 then raise exception 'Falta el diagnóstico de %: escribí qué tenía y qué se hizo.', new.nro_orden; end if;
  if not exists (select 1 from public.fotos f where f.reparacion_id = new.id and f.momento in ('diagnostico','final')) then raise exception 'Falta una foto del trabajo en %.', new.nro_orden; end if;
  return new;
end $$;
revoke execute on function privado.exigir_informe() from public;
drop trigger if exists zz_exigir_informe on public.reparaciones;
create trigger zz_exigir_informe before update on public.reparaciones for each row execute function privado.exigir_informe();
notify pgrst, 'reload schema';
commit;
