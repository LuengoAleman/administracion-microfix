import { supabase } from "../supabase.js"
export const miGuia = () => supabase.rpc("mi_guia")
export const guardarNivel = n => supabase.rpc("guardar_nivel", { p_tecnico: n.tecnico ?? null, p_admin: n.admin ?? null })
export const guiaEquipo = () => supabase.rpc("guia_equipo")
