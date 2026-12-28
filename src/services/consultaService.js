import { supabase } from "../supabase.js"
export const consultarEstado = dato => supabase.rpc("consultar_estado", { p_dato: dato })
export const misOrdenes = (dni, telefono) => supabase.rpc("mis_ordenes", { p_dni: dni, p_telefono: telefono })
export const verOrden = codigo => supabase.rpc("ver_orden", { p_codigo: codigo }).maybeSingle()
export const temaOrden = codigo => supabase.rpc("tema_orden", { p_codigo: codigo })
export async function fotosOrden(codigo) { const { data, error } = await supabase.functions.invoke("fotos-viaje", { body: { codigo, que: "ingreso" } }); return error ? [] : data?.fotos || [] }
export const ordenCliente = codigo => supabase.rpc("orden_cliente", { p_codigo: codigo })
export const responderPresupuesto = (codigo, acepta) => supabase.rpc("responder_presupuesto", { p_codigo: codigo, p_acepta: acepta })
