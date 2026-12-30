import { supabase } from "../supabase.js"
export const empezarTrabajo = (orden, estimado) => supabase.rpc("empezar_trabajo", { p_orden: orden, p_estimado: estimado })
export const pausarTrabajo = (novedad, falta) => supabase.rpc("pausar_con_novedad", { p_novedad: novedad, p_falta: falta || null })
export const anotarAvance = (orden, tipo, texto = "", mas = 0) => supabase.rpc("anotar_avance", { p_orden: orden, p_tipo: tipo, p_texto: texto, p_mas: mas })
export const pedirPrioridad = (orden, motivo) => supabase.rpc("pedir_prioridad", { p_orden: orden, p_motivo: motivo })
export async function preguntarAsistente(cuerpo) {
  const { data, error } = await supabase.functions.invoke("asistente", { body: cuerpo })
  if (!error) return { data }
  const detalle = await error.context?.json?.().catch(() => null)
  return { error: detalle?.error || "No pudimos consultar al asistente. Probá de nuevo." }
}
