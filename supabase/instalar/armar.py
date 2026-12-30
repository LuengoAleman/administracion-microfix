"""Junta todos los archivos de supabase/ en uno solo para pasar una base vieja a la versión nueva.
Uso: python3 supabase/instalar/armar.py > supabase/instalar/oficial.sql
Se ejecuta en UNA transacción: si algo falla o cambia un dato cargado, no queda nada a medias.
Antes: select set_config('migracion.correo', 'correo-del-gerente', false);"""
import re, pathlib
D = pathlib.Path(__file__).parent.parent
ORDEN = "actualizacion_tablero usuarios_y_seguridad recepcion_y_taller agenda_y_permisos permisos repuestos_y_caja fotos_y_compras precio_cliente precios registro_web envios numeros_unicos guardia guardia_viaje niveles versiones gremio catalogos_propios empresa avisos express traslados respaldos tema asistencia numero_libre presencia recepcion_guiada novedades_al_trabajar consulta_y_viajes quien_pone_precio stock_de_scrap costo_y_proveedor".split()
def cambiar(s, a, b):
    assert s.count(a) == 1, a[:70]
    return s.replace(a, b)
VIEJAS = {"reparaciones": "id user_id cliente_nombre cliente_tel cliente_email cliente_id marca modelo tipo descripcion estado operario_id costo_pieza precio_mo precio_total fecha created_at", "clientes": "id user_id nombre telefono email notas fecha created_at", "operarios": "id user_id nombre telefono email rol created_at", "stock": "id user_id nombre categoria cantidad minimo costo_unitario proveedor created_at", "gastos": "id user_id concepto monto fecha categoria created_at"}
huella = lambda t: f"(select count(*) || ' ' || coalesce(md5(string_agg(concat_ws('|', {', '.join(f'coalesce(x.{c}::text, chr(0x2205))' for c in VIEJAS[t].split())}), '~' order by x.id)), '') from public.{t} x)"
print("""do $$ begin
  if to_regclass('public.equipo') is not null then raise exception 'Esta base ya está actualizada. No se cambió nada.'; end if;
end $$;
create temp table antes on commit drop as select x.* from (values""")
print(",\n".join(f"  ('{t}', {huella(t)})" for t in VIEJAS) + ") x(tabla, huella);")
print("create temp table numeros_antes on commit drop as select id, nro_orden, notas from public.reparaciones;")
for n in ORDEN:
    s = (D / f"{n}.sql").read_text()
    if n == "usuarios_y_seguridad":
        s = cambiar(s, "v_correo text := 'CAMBIAR@POR-TU-CORREO.com';", "v_correo text := current_setting('migracion.correo');")
        # Cada cuenta conserva lo suyo: lo de otras cuentas queda guardado, pero no se mezcla con el taller
        s = cambiar(s, "set creado_por = coalesce(creado_por, user_id), user_id = %L where user_id is distinct from %L', t, v_dueno, v_dueno);", "set creado_por = coalesce(creado_por, user_id)', t);")
    if n == "numeros_unicos":
        s = cambiar(s, "partition by r.nro_orden order", "partition by r.user_id, r.nro_orden order")
        s = cambiar(s, "m as (select max(substring(nro_orden from 5)::int) t from x)", "m as (select r.user_id, max(substring(x.nro_orden from 5)::int) t from x join public.reparaciones r on r.id = x.id group by 1)")
        s = cambiar(s, "over (order by r.created_at, r.id)", "over (partition by r.user_id order by r.created_at, r.id)")
        s = cambiar(s, "cross join m where", "join m on m.user_id = r.user_id where")
    s = re.sub(r"(?mi)^(begin|commit);\s*$", "", s)
    print(f"\n-- ===== {n}.sql =====\n{s}")
print("\n-- ===== comprobación: nada de lo cargado puede haber cambiado =====\ndo $$ declare n int; begin")
for t in VIEJAS:
    print(f"  if (select huella from antes where tabla = '{t}') is distinct from {huella(t)} then raise exception 'Cambió algo en {t}. No se guardó nada.'; end if;")
print("""  select count(*) into n from numeros_antes a join public.reparaciones r using (id) where r.nro_orden is distinct from a.nro_orden and r.notas not like '%Nº anterior: ' || a.nro_orden;
  if n > 0 then raise exception 'Hay % números de orden cambiados sin aviso.', n; end if;
  select count(*) into n from numeros_antes a join public.reparaciones r using (id) where r.notas is distinct from a.notas and r.nro_orden is not distinct from a.nro_orden;
  if n > 0 then raise exception 'Cambiaron % notas.', n; end if;
end $$;""")
