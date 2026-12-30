import { supabase } from "../supabase.js"
const VENCE = 3600
export async function subirFoto({ blob, negocio, reparacion_id, momento, cara = null, marcas = [] }) {
  const ruta = `${negocio}/${reparacion_id}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from("equipos").upload(ruta, blob, { contentType: "image/jpeg" })
  if (error) return { error }
  return supabase.from("fotos").insert({ user_id: negocio, reparacion_id, momento, ruta, cara, marcas }).select().single()
}
async function conLinks(filas) {
  if (!filas.length) return []
  // Las del mensajero están guardadas aparte
  const links = {}
  for (const d of ["equipos", "viajes"]) {
    const rutas = filas.filter(f => (f.deposito || "equipos") === d).map(f => f.ruta)
    if (rutas.length) (await supabase.storage.from(d).createSignedUrls(rutas, VENCE)).data?.forEach((x, i) => { links[rutas[i]] = x.signedUrl })
  }
  return filas.map(f => ({ ...f, url: links[f.ruta] })).filter(f => f.url)
}
export async function fotosDe(reparacion_id) {
  const { data, error } = await supabase.from("fotos").select("*").eq("reparacion_id", reparacion_id).order("created_at")
  return error ? { error } : { data: await conLinks(data) }
}
export const momentosDe = reparacion_id => supabase.from("fotos").select("momento").eq("reparacion_id", reparacion_id)
// Solo los daños marcados, para imprimirlos en la orden
export const marcasDe = reparacion_id => supabase.from("fotos").select("cara,marcas,momento").eq("reparacion_id", reparacion_id).eq("momento", "ingreso").order("created_at")
// Una foto de ingreso ya cargada en el taller, como referencia del modelo
export async function fotoReferencia(ids) {
  if (!ids.length) return null
  const { data } = await supabase.from("fotos").select("*").in("reparacion_id", ids.slice(0, 40)).eq("momento", "ingreso").or("cara.is.null,cara.eq.dorso").order("created_at", { ascending: false }).limit(1)
  return (await conLinks(data || []))[0]?.url || null
}
export async function identificar(imagen) {
  const { data, error } = await supabase.functions.invoke("identificar-equipo", { body: { imagen } })
  if (!error) return { data }
  const cuerpo = await error.context?.json?.().catch(() => null)
  return { error: { message: cuerpo?.error || "sin_clave" } }
}
