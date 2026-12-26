import { supabase } from "../supabase.js"
// Cliente
export const opcionesTurno = () => supabase.rpc("opciones_turno")
export const turnosLibres = (servicio, marca, modelo) => supabase.rpc("turnos_libres", { p_servicio: servicio, p_marca: marca, p_modelo: modelo })
export const reservarTurno = p => supabase.rpc("reservar_turno", { p })
export const verTurno = codigo => supabase.rpc("ver_turno", { p_codigo: codigo })
export const cancelarTurno = codigo => supabase.rpc("cancelar_turno", { p_codigo: codigo })
export async function mandarComprobante(codigo, blob) {
  const ruta = `${codigo}/${crypto.randomUUID()}.${blob.type === "application/pdf" ? "pdf" : "jpg"}`
  const { error } = await supabase.storage.from("comprobantes").upload(ruta, blob, { contentType: blob.type })
  return error ? { error } : supabase.rpc("informar_sena", { p_codigo: codigo, p_ruta: ruta })
}
// Equipo
export const updateTurno = (id, cambios) => supabase.from("turnos").update(cambios).eq("id", id).select().single()
export const verComprobante = ruta => supabase.storage.from("comprobantes").createSignedUrl(ruta, 600)
export const leerAgenda = () => supabase.from("agenda").select("*").maybeSingle()
export const guardarAgenda = datos => supabase.from("agenda").upsert(datos).select().single()
export const guardarServicio = ({ id, ...datos }) => id ? supabase.from("servicios").update(datos).eq("id", id).select().single() : supabase.from("servicios").insert(datos).select().single()
export const borrarServicio = id => supabase.from("servicios").delete().eq("id", id)
