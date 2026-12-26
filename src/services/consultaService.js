import { supabase } from "../supabase.js"
export const consultarEstado = dato => supabase.rpc("consultar_estado", { p_dato: dato })
