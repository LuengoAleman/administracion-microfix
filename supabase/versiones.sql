-- MICROFIX: varios talleres separados, versiones de la herramienta, gremio, externos y novedades. Va DESPUÉS de niveles.sql.
begin;
-- 1) Versión y dirección web de cada taller. Sin módulos cargados se ve todo
alter table public.negocio add column if not exists version int not null default 4 check (version between 1 and 4);
alter table public.negocio add column if not exists modulos text[];
alter table public.negocio add column if not exists slug text unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,39}$');
alter table public.negocio add column if not exists instagram text;

-- El taller principal es el dueño de la herramienta
create or replace function privado.principal() returns uuid language sql stable security definer set search_path = '' as $$ select dueno_id from public.equipo where user_id = dueno_id order by created_at limit 1 $$;
create or replace function privado.es_plataforma() returns boolean language sql stable security definer set search_path = '' as $$ select coalesce(privado.es_gerente() and privado.negocio() = privado.principal(), false) $$;
-- La web pública dice de qué taller es. Si ese taller no existe devuelve vacío, nunca otro taller
create or replace function privado.negocio_publico() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v text := substring(nullif(current_setting('request.headers', true),'')::json->>'x-client-info' from '^taller/([a-z0-9-]+)$');
begin
  if v is not null then return (select n.user_id from public.negocio n where n.slug = v); end if;
  return coalesce(privado.negocio(), privado.principal());
end $$;
create or replace function public.taller_publico() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('slug', n.slug, 'nombre', coalesce(n.nombre,'Microfix'), 'modulos', n.modulos, 'telefono', n.telefono, 'instagram', n.instagram, 'principal', x.id = privado.principal())
  from (select privado.negocio_publico() id) x left join public.negocio n on n.user_id = x.id where x.id is not null $$;

create or replace function public.elegir_version(p_version int, p_modulos text[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not privado.es_gerente() then raise exception 'Solo el gerente puede elegir la versión.'; end if;
  if p_modulos is null or not p_modulos <@ array['tareas','turnos','caja','equipo','gremio','repuestos','areas','finanzas','guardia','externos'] then raise exception 'Esa función no existe.'; end if;
  insert into public.negocio(user_id, version, modulos) values (privado.negocio(), p_version, p_modulos) on conflict (user_id) do update set version = excluded.version, modulos = excluded.modulos;
end $$;
create or replace function public.mi_guia() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('tecnico', a.nivel_tecnico, 'admin', a.nivel_admin, 'hechos', privado.hechos(a.dueno_id, coalesce(nullif(a.nombre,''), a.email)),
    'version', coalesce(n.version, 4), 'modulos', n.modulos, 'taller', n.nombre, 'slug', n.slug, 'plataforma', privado.es_plataforma(), 'principal', a.dueno_id = privado.principal())
  from privado.acceso() a left join public.negocio n on n.user_id = a.dueno_id where a.id is not null $$;

-- 2) Alta de un taller nuevo: la hace la función del servidor "invitar", a pedido del taller principal
create or replace function public.alta_taller(p_user uuid, p_email text, p_nombre text, p_taller text, p_slug text, p_version int, p_modulos text[]) returns void language plpgsql security definer set search_path = '' as $$
declare v_op uuid;
begin
  if exists (select 1 from public.equipo where user_id = p_user) then raise exception 'Esa persona ya pertenece a un taller.'; end if;
  insert into public.operarios(user_id, nombre, telefono, rol) values (p_user, p_nombre, '', 'Técnico') returning id into v_op;
  insert into public.equipo(dueno_id, user_id, nombre, email, rol, operario_id) values (p_user, p_user, p_nombre, lower(p_email), 'gerente', v_op);
  insert into public.negocio(user_id, nombre, slug, version, modulos) values (p_user, p_taller, p_slug, p_version, p_modulos);
  insert into public.agenda(user_id) values (p_user) on conflict do nothing;
  insert into public.servicios(user_id, orden, nombre, tipo, minutos_presion, minutos_pegado, minutos_iphone, reservable, condiciones)
    select p_user, orden, nombre, tipo, minutos_presion, minutos_pegado, minutos_iphone, reservable, condiciones from public.servicios where user_id = privado.principal();
end $$;
create or replace function public.talleres() returns table (nombre text, slug text, version int, personas bigint, ordenes bigint, desde timestamptz) language sql stable security definer set search_path = '' as $$
  select n.nombre, n.slug, n.version, (select count(*) from public.equipo e where e.dueno_id = n.user_id and e.activo), (select count(*) from public.reparaciones r where r.user_id = n.user_id and r.created_at > now() - interval '30 days'), (select e.created_at from public.equipo e where e.user_id = n.user_id)
  from public.negocio n where privado.es_plataforma() order by 6 $$;

-- 3) Lo que hasta ahora suponía un solo taller
alter table public.zonas_guardia add column if not exists user_id uuid references auth.users(id);
update public.zonas_guardia set user_id = privado.principal() where user_id is null;
alter policy "ver" on public.zonas_guardia using (user_id = (select privado.negocio()));
alter policy "editar" on public.zonas_guardia using (user_id = (select privado.negocio()) and (select privado.es_gerente())) with check (user_id = (select privado.negocio()));
create or replace function public.opciones_guardia() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('activa', a.guardia_activa and coalesce(a.guardia_telefono,'') <> '' and exists (select 1 from public.zonas_guardia z where z.user_id = a.user_id and z.activa), 'precio', a.guardia_precio, 'condiciones', a.guardia_condiciones, 'demora', a.guardia_demora, 'salida', a.guardia_salida, 'telefono', n.telefono, 'titular_legal', n.titular_legal, 'cuit', n.cuit, 'direccion', n.direccion, 'mp', a.mp_activo,
    'zonas', case when a.guardia_activa then (select jsonb_agg(jsonb_build_object('partido', z.partido, 'localidad', z.localidad, 'viaje', to_jsonb(privado.viaje(z.minutos, a.guardia_salida))) order by z.partido = 'CABA', z.partido, z.localidad) from public.zonas_guardia z where z.user_id = a.user_id and z.activa) end)
  from public.agenda a left join public.negocio n on n.user_id = a.user_id where a.user_id = privado.negocio_publico() $$;
create or replace function public.pedir_guardia(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.agenda; z public.zonas_guardia; v int[]; v_cod text; t text := regexp_replace(coalesce(p->>'telefono',''),'\D','','g'); n text := left(trim(coalesce(p->>'nombre','')),80); d text := left(trim(coalesce(p->>'direccion','')),160);
  h json := nullif(current_setting('request.headers', true),'')::json; v_ip text := 'guardia ' || coalesce(h->>'cf-connecting-ip', trim(split_part(h->>'x-forwarded-for', ',', -1)), '?');
begin
  delete from public.consultas_publicas where momento < now() - interval '1 day';
  if (select count(*) from public.consultas_publicas q where q.ip = v_ip and q.momento > now() - interval '1 hour') >= 6 then return jsonb_build_object('error','Hubo muchos intentos. Escribinos por WhatsApp.'); end if;
  insert into public.consultas_publicas(ip) values (v_ip);
  select * into a from public.agenda where user_id = privado.negocio_publico();
  if a.user_id is null or not a.guardia_activa or coalesce(a.guardia_telefono,'') = '' then return jsonb_build_object('error','La guardia no está disponible en este momento. Escribinos por WhatsApp.'); end if;
  if length(n) < 3 then return jsonb_build_object('error','Falta tu nombre y apellido.'); end if;
  if length(t) not between 10 and 13 then return jsonb_build_object('error','Revisá el celular, con código de área.'); end if;
  if length(d) < 6 then return jsonb_build_object('error','Escribí la dirección completa.'); end if;
  select * into z from public.zonas_guardia x where x.user_id = a.user_id and x.partido = p->>'partido' and x.localidad = p->>'localidad' and x.activa;
  if z.localidad is null then return jsonb_build_object('error','Todavía no llegamos a esa zona.'); end if;
  if (p->>'acepta') is distinct from 'true' then return jsonb_build_object('error','Tenés que aceptar las condiciones.'); end if;
  v := privado.viaje(z.minutos, a.guardia_salida);
  perform set_config('microfix.quien', 'Cliente', true);
  insert into public.turnos(user_id, guardia, cliente_nombre, cliente_tel, servicio, tipo, marca, modelo, detalle, inicio, minutos, sena, precio_inicial, condiciones, retiro, viaje_desde, viaje_hasta)
  values (a.user_id, true, n, t, 'Guardia 24 h: equipo mojado', 'Limpieza química', left(p->>'marca',40), coalesce(nullif(left(trim(p->>'modelo'),80),''),'Modelo a confirmar'), left(p->>'detalle',400), now(), 60, a.guardia_precio, a.guardia_precio,
    a.guardia_condiciones || E'\n• TIEMPOS: retiro estimado entre ' || v[1] || ' y ' || v[2] || ' minutos después de confirmar el pago, según el tránsito.' || coalesce(' ' || nullif(a.guardia_demora,'') || '.', ''),
    'Retirar: ' || d || ', ' || z.localidad || case when z.partido = 'CABA' then ', CABA' else ', Buenos Aires' end, v[1], v[2]) returning codigo into v_cod;
  return jsonb_build_object('codigo', v_cod);
end $$;
-- La cuenta de Mercado Pago conectada es la del taller principal: ningún otro puede cobrar con ella
create or replace function privado.cuidar_mp() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.mp_activo and new.user_id <> privado.principal() then raise exception 'El cobro con tarjeta todavía no está disponible para este taller.'; end if;
  return new;
end $$;
drop trigger if exists cuidar_mp on public.agenda;
create trigger cuidar_mp before insert or update on public.agenda for each row execute function privado.cuidar_mp();
-- Sin el módulo de repuestos no se arman compras solas al confirmar un turno
create or replace function privado.sin_compras() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.negocio n where n.user_id = new.user_id and n.modulos is not null and not 'repuestos' = any(n.modulos)) then return null; end if;
  return new;
end $$;
drop trigger if exists sin_compras on public.compras;
create trigger sin_compras before insert on public.compras for each row when (new.turno_id is not null) execute function privado.sin_compras();

-- 4) Gremio, externos y desde cuándo está en cada estado
alter table public.clientes add column if not exists tipo text not null default 'final' check (tipo in ('final','gremio'));
alter table public.operarios add column if not exists externo boolean not null default false;
alter table public.reparaciones add column if not exists estado_desde timestamptz;
create or replace function privado.estado_desde() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.estado_desde := now(); elsif new.estado is distinct from old.estado then new.estado_desde := now(); end if;
  return new;
end $$;
drop trigger if exists zz_estado_desde on public.reparaciones;
create trigger zz_estado_desde before insert or update on public.reparaciones for each row execute function privado.estado_desde();

revoke execute on function privado.principal(), privado.es_plataforma(), privado.cuidar_mp(), privado.sin_compras(), privado.estado_desde() from public;
revoke execute on function public.elegir_version(int, text[]), public.talleres() from public, anon;
grant execute on function public.elegir_version(int, text[]), public.talleres() to authenticated;
revoke execute on function public.alta_taller(uuid, text, text, text, text, int, text[]) from public, anon, authenticated;
grant execute on function public.alta_taller(uuid, text, text, text, text, int, text[]) to service_role;
revoke execute on function public.taller_publico() from public;
grant execute on function public.taller_publico() to anon, authenticated;
notify pgrst, 'reload schema';
commit;
