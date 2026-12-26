import { supabase } from "../supabase.js"
export const NEGOCIO_BASE = { nombre: "Microfix", direccion: "", telefono: "", horario: "", condiciones: "", titular_legal: "", cuit: "", ancho_termica: 80 }
export const leerNegocio = () => supabase.from("negocio").select("*").maybeSingle()
export const guardarNegocio = datos => supabase.from("negocio").upsert(datos).select().single()
