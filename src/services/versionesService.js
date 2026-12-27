import { supabase } from "../supabase.js"
export const elegirVersion = (version, modulos) => supabase.rpc("elegir_version", { p_version: version, p_modulos: modulos })
export const tallerPublico = () => supabase.rpc("taller_publico")
export const listarTalleres = () => supabase.rpc("talleres")
