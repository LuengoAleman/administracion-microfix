import { supabase } from "../supabase.js"
export const crearTipo = ({ nombre, area, categoria }) => supabase.from("tipos_propios").insert({ nombre: nombre.trim(), area, categoria: categoria || null }).select().single()
export const crearModelo = ({ marca, modelo }) => supabase.from("modelos_propios").insert({ marca: marca.trim(), modelo: modelo.trim() }).select().single()
export const borrarTipo = id => supabase.from("tipos_propios").delete().eq("id", id).select()
export const borrarModelo = id => supabase.from("modelos_propios").delete().eq("id", id).select()
