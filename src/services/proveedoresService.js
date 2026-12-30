import { supabase } from "../supabase.js"
export const leerProveedores = () => supabase.from("proveedores").select("*").order("nombre")
export const guardarProveedor = ({ id, ...p }) => id ? supabase.from("proveedores").update(p).eq("id", id).select().single() : supabase.from("proveedores").insert(p).select().single()
export const borrarProveedor = id => supabase.from("proveedores").delete().eq("id", id)
export const costosDe = (tipo, marca, modelo) => supabase.rpc("costos_de", { p_tipo: tipo, p_marca: marca || "", p_modelo: modelo })
