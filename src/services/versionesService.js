import { supabase } from "../supabase.js"
export const elegirVersion = (version, modulos) => supabase.rpc("elegir_version", { p_version: version, p_modulos: modulos })
let publico
// Se pide una sola vez por página; si falla, se vuelve a pedir
export const tallerPublico = () => publico ||= supabase.rpc("taller_publico").then(r => { if (r.error) publico = null; return r })
export const listarTalleres = () => supabase.rpc("talleres")
