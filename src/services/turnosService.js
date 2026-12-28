import { supabase } from "../supabase.js"
// Cliente
export const opcionesTurno = () => supabase.rpc("opciones_turno")
export const turnosLibres = (servicio, marca, modelo) => supabase.rpc("turnos_libres", { p_servicio: servicio, p_marca: marca, p_modelo: modelo })
export const precioTurno = (servicio, marca, modelo) => supabase.rpc("precio_turno", { p_servicio: servicio, p_marca: marca, p_modelo: modelo })
export const cuposExpress = () => supabase.rpc("cupos_express")
export const completarDatos = p => supabase.rpc("completar_datos", { p })
export const avisarLlegada = (codigo, que) => supabase.rpc("avisar_llegada", { p_codigo: codigo, p_que: que })
export const reservarTurno = p => supabase.rpc("pedir_turno", { p })
export const retirosEnvio = (servicio, marca, modelo) => supabase.rpc("retiros_envio", { p_servicio: servicio, p_marca: marca, p_modelo: modelo })
export const entregasEnvio = desde => supabase.rpc("entregas_envio", { p_desde: new Date(desde).toISOString() })
export const verTurno = codigo => supabase.rpc("ver_turno", { p_codigo: codigo })
export const cancelarTurno = codigo => supabase.rpc("cancelar_turno", { p_codigo: codigo })
export async function mandarComprobante(codigo, blob) {
  const ruta = `${codigo}/${crypto.randomUUID()}.${blob.type === "application/pdf" ? "pdf" : "jpg"}`
  const { error } = await supabase.storage.from("comprobantes").upload(ruta, blob, { contentType: blob.type })
  return error ? { error } : supabase.rpc("informar_sena", { p_codigo: codigo, p_ruta: ruta })
}
// Fotos, apenas se reserva
export async function completarTurno(codigo, fotos) {
  const res = await Promise.all(Object.entries(fotos).filter(([, b]) => b).map(([cara, blob]) => supabase.storage.from("turnos").upload(`${codigo}/${cara}.jpg`, blob, { contentType: "image/jpeg" })))
  const { data, error } = await supabase.rpc("completar_turno", { p_codigo: codigo, p_retiro: null })
  return { sinFotos: !!error || !data || res.some(r => r.error) }
}
export const solicitarRegistro = p => supabase.rpc("solicitar_registro", { p })
// Equipo
export const resolverRegistro = (id, aprobar, motivo) => supabase.rpc("resolver_registro", { p_id: id, p_aprobar: aprobar, p_motivo: motivo })
export async function fotosTurno(t) {
  const { data, error } = await supabase.storage.from("turnos").createSignedUrls(t.fotos.map(c => `${t.codigo}/${c}.jpg`), 3600)
  return error ? { error } : { data: t.fotos.map((cara, i) => ({ cara, url: data[i]?.signedUrl })).filter(f => f.url) }
}
export const updateTurno = (id, cambios) => supabase.from("turnos").update(cambios).eq("id", id).select().single()
export const verComprobante = ruta => supabase.storage.from("comprobantes").createSignedUrl(ruta, 600)
export const leerAgenda = () => supabase.from("agenda").select("*").maybeSingle()
export const guardarAgenda = datos => supabase.from("agenda").upsert(datos).select().single()
export const guardarServicio = ({ id, ...datos }) => id ? supabase.from("servicios").update(datos).eq("id", id).select().single() : supabase.from("servicios").insert(datos).select().single()
export const borrarServicio = id => supabase.from("servicios").delete().eq("id", id)
