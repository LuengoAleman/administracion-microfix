import { supabase } from "../supabase.js"
export const listarEquipo = () => supabase.from("equipo").select("*").order("created_at")
export const updateMiembro = (id, cambios) => supabase.from("equipo").update(cambios).eq("id", id).select().single()
export const listarMovimientos = () => supabase.from("movimientos").select("*").order("id", { ascending: false }).limit(100)
export async function invitar(datos) {
  const { data, error } = await supabase.functions.invoke("invitar", { body: datos })
  if (!error) return { data }
  const cuerpo = await error.context?.json?.().catch(() => null)
  return { error: { message: cuerpo?.error || "La función «invitar» todavía no está instalada en Supabase." } }
}
