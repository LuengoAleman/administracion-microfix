import { supabase } from "../supabase.js"
export const salirViaje = id => supabase.rpc("salir_viaje", { p_viaje: id })
export const asignarViaje = (id, persona) => supabase.rpc("asignar_viaje", { p_viaje: id, p_persona: persona || null })
export const leerMensajeros = () => supabase.rpc("mensajeros")
export const recibirViaje = id => supabase.rpc("recibir_viaje", { p_viaje: id })
export const cerrarObjecion = (id, nota) => supabase.rpc("cerrar_objecion", { p_viaje: id, p_nota: nota })
export const mandarABuscar = (compra, direccion, persona) => supabase.rpc("viaje_compra", { p_compra: compra, p_direccion: direccion, p_persona: persona || null })
export async function confirmarViaje(id, fotos, nota) {
  const rutas = {}
  // Primero suben las fotos; si una falla no se confirma nada y se puede reintentar
  for (const [cara, blob] of Object.entries(fotos)) {
    const ruta = `${id}/${cara}-${crypto.randomUUID()}.jpg`
    const { error } = await supabase.storage.from("viajes").upload(ruta, blob, { contentType: "image/jpeg" })
    if (error) return { error: { message: "No subieron las fotos. Buscá señal y tocá de nuevo: no se pierden." } }
    rutas[cara] = ruta
  }
  return supabase.rpc("confirmar_viaje", { p: { id, ...rutas, nota } })
}
export async function fotosViaje(v) {
  const rutas = ["fachada", "frente", "dorso"].filter(k => v[k]).map(k => v[k])
  if (!rutas.length) return []
  const { data } = await supabase.storage.from("viajes").createSignedUrls(rutas, 3600)
  return (data || []).filter(x => x.signedUrl).map(x => ({ cara: x.path.split("/")[1].split("-")[0], url: x.signedUrl }))
}
// Lo que ve el cliente, con el código de su orden
export async function trasladosCliente(codigo) {
  const { data, error } = await supabase.rpc("viajes_cliente", { p_codigo: codigo })
  if (error || !data?.length) return { data: [], error }
  const { data: f, error: sin } = await supabase.functions.invoke("fotos-viaje", { body: { codigo } })
  return { data: data.map(v => ({ ...v, fotos: (f?.fotos || []).filter(x => x.viaje === v.id) })), sinFotos: !!sin }
}
export const responderViaje = (codigo, id, ok, nota) => supabase.rpc("responder_viaje", { p_codigo: codigo, p_viaje: id, p_ok: ok, p_nota: nota || null })
