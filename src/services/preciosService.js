import { supabase } from "../supabase.js"
export const guardarPrecio = ({ id, ...datos }) => id ? supabase.from("precios").update({ ...datos, actualizado: new Date().toISOString() }).eq("id", id).select().single() : supabase.from("precios").insert(datos).select().single()
export const borrarPrecio = id => supabase.from("precios").delete().eq("id", id)
export const subirPrecios = (porcentaje, tipo, marca) => supabase.rpc("subir_precios", { p_porcentaje: porcentaje, p_tipo: tipo || null, p_marca: marca || null })
