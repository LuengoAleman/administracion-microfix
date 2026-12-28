-- Tipos de reparación y modelos que agrega cada taller, y ayudas que cada persona ya no quiere ver
begin;
alter table public.equipo add column if not exists ayudas_ocultas text[] not null default '{}';

create table if not exists public.tipos_propios (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default privado.negocio() references auth.users(id),
  nombre text not null check (nombre = btrim(nombre) and length(nombre) between 3 and 60 and lower(nombre) <> 'otro'),
  area text not null check (area in ('recepcion','microelectronica','remanufactura','piezas')),
  categoria text check (categoria in ('Pantallas','Vidrios','Baterías','Conectores','Cámaras','Otros')),
  created_at timestamptz not null default now()
);
create unique index if not exists tipos_propios_unico on public.tipos_propios (user_id, lower(nombre));
create table if not exists public.modelos_propios (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default privado.negocio() references auth.users(id),
  marca text not null check (marca = btrim(marca) and length(marca) between 2 and 40),
  modelo text not null check (modelo = btrim(modelo) and length(modelo) between 1 and 80),
  created_at timestamptz not null default now()
);
create unique index if not exists modelos_propios_unico on public.modelos_propios (user_id, lower(marca), lower(modelo));

-- Todo el equipo del taller los ve y los agrega. Borrar, solo el gerente. Nadie ve los de otro taller
do $$ declare t text; begin foreach t in array array['tipos_propios','modelos_propios'] loop
  execute format('alter table public.%I enable row level security', t);
  execute format('revoke all on public.%I from anon, authenticated', t);
  execute format('grant select, insert, delete on public.%I to authenticated', t);
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t) then
    execute format('create policy "ver" on public.%I for select to authenticated using (user_id = (select privado.negocio()))', t);
    execute format('create policy "crear" on public.%I for insert to authenticated with check (user_id = (select privado.negocio()))', t);
    execute format('create policy "borrar" on public.%I for delete to authenticated using (user_id = (select privado.negocio()) and (select privado.es_gerente()))', t);
    execute format('create trigger registrar after insert or update or delete on public.%I for each row execute function privado.registrar()', t);
  end if;
end loop; end $$;

create or replace function public.ocultar_ayuda(p_tab text, p_ocultar boolean) returns text[] language plpgsql security definer set search_path = '' as $$
declare v text[];
begin
  if auth.uid() is null or (privado.acceso()).id is null then raise exception 'No tenés acceso.'; end if;
  if p_tab is not null and p_tab !~ '^[a-z]{2,20}$' then raise exception 'Esa ayuda no existe.'; end if;
  -- Sin pantalla y sin ocultar: vuelven a mostrarse todas
  update public.equipo set ayudas_ocultas = case when p_tab is null then case when p_ocultar then ayudas_ocultas else '{}'::text[] end
    when p_ocultar then (array_append(array_remove(ayudas_ocultas, p_tab), p_tab))[1:40] else array_remove(ayudas_ocultas, p_tab) end
  where user_id = auth.uid() and activo returning ayudas_ocultas into v;
  return v;
end $$;
revoke execute on function public.ocultar_ayuda(text, boolean) from public, anon;
grant execute on function public.ocultar_ayuda(text, boolean) to authenticated;

create or replace function public.mi_guia() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('tecnico', a.nivel_tecnico, 'admin', a.nivel_admin, 'hechos', privado.hechos(a.dueno_id, coalesce(nullif(a.nombre,''), a.email)),
    'version', coalesce(n.version, 4), 'modulos', n.modulos, 'taller', n.nombre, 'slug', n.slug, 'plataforma', privado.es_plataforma(), 'principal', a.dueno_id = privado.principal(),
    'gremio_descuento', coalesce((select g.gremio_descuento from public.agenda g where g.user_id = a.dueno_id), 0), 'ocultas', to_jsonb(a.ayudas_ocultas))
  from privado.acceso() a left join public.negocio n on n.user_id = a.dueno_id where a.id is not null $$;
notify pgrst, 'reload schema';
commit;
