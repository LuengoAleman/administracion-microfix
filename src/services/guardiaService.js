import { supabase } from "../supabase.js"
export const opcionesGuardia = () => supabase.rpc("opciones_guardia")
export const pedirGuardia = p => supabase.rpc("pedir_guardia", { p })
export const completarGuardia = p => supabase.rpc("completar_guardia", { p })
export const verGuardia = codigo => supabase.rpc("ver_guardia", { p_codigo: codigo })
export async function mandarPagoGuardia(codigo, blob) {
  const ruta = `${codigo}/${crypto.randomUUID()}.${blob.type === "application/pdf" ? "pdf" : "jpg"}`
  const { error } = await supabase.storage.from("comprobantes").upload(ruta, blob, { contentType: blob.type })
  return error ? { error } : supabase.rpc("informar_guardia", { p_codigo: codigo, p_ruta: ruta })
}
export const pedirArrepentimiento = p => supabase.rpc("pedir_arrepentimiento", { p })
export const resolverArrepentimiento = (id, devuelto, respuesta) => supabase.rpc("resolver_arrepentimiento", { p_id: id, p_devuelto: devuelto, p_respuesta: respuesta })
export const tomarGuardia = telefono => supabase.rpc("tomar_guardia", { p_telefono: telefono })
// Más allá de 25 km por calle desde Ezpeleta no hay guardia
export const leerZonas = () => supabase.from("zonas_guardia").select("*").lt("km", 25).order("partido").order("localidad")
export const activarZonas = (partido, activa, localidad) => { const q = supabase.from("zonas_guardia").update({ activa }).eq("partido", partido).lt("km", 25); return (localidad ? q.eq("localidad", localidad) : q).select() }
async function mercadoPago(cuerpo) {
  const { data, error } = await supabase.functions.invoke("mercado-pago", { body: cuerpo })
  if (!error) return { data }
  return { error: (await error.context?.json?.().catch(() => null))?.error || "No se pudo abrir Mercado Pago. Probá con transferencia." }
}
export const crearPago = codigo => mercadoPago({ codigo })
export const verificarPago = codigo => mercadoPago({ codigo, accion: "verificar" })
