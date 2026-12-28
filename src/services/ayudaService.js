import { supabase } from "../supabase.js"
export const crearConsulta = (titulo, detalle, solucion) => supabase.rpc("crear_consulta", { p_titulo: titulo, p_detalle: detalle || "", p_solucion: solucion || null })
export const responderConsulta = (id, texto) => supabase.rpc("responder_consulta", { p_consulta: id, p_texto: texto })
export const meSirvio = id => supabase.rpc("me_sirvio", { p_respuesta: id })
export const borrarConsulta = id => supabase.rpc("borrar_consulta", { p_consulta: id })
