import { supabase } from "../supabase.js"
export const enviarConsulta = p => supabase.rpc("enviar_consulta", { p })
export const revisarConsulta = p => supabase.rpc("revisar_consulta", { p })
export const meSirvio = id => supabase.rpc("me_sirvio", { p_consulta: id })
