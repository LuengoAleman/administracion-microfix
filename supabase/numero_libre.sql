-- Dos órdenes nunca chocan por el número: si ya está usado, la base pone el siguiente. Va DESPUÉS de asistencia.sql.
begin;
create or replace function privado.numero_libre() returns trigger language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if new.user_id is null then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('orden-' || new.user_id::text, 0));
  if coalesce(trim(new.nro_orden),'') = '' or (new.nro_orden ~ '^ORD-\d{1,8}$' and exists (select 1 from public.reparaciones r where r.user_id = new.user_id and r.nro_orden = new.nro_orden)) then
    select coalesce(max(substring(r.nro_orden from 5)::int), 0) + 1 into n from public.reparaciones r where r.user_id = new.user_id and r.nro_orden ~ '^ORD-\d{1,8}$';
    new.nro_orden := 'ORD-' || case when n < 10000 then lpad(n::text, 4, '0') else n::text end;
  end if;
  return new;
end $$;
revoke execute on function privado.numero_libre() from public, anon, authenticated;
drop trigger if exists aa_numero_libre on public.reparaciones;
create trigger aa_numero_libre before insert on public.reparaciones for each row execute function privado.numero_libre();
commit;
