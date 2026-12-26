import { supabase } from "../supabase.js"
export async function loadAdminData(uid) {
  const [reparaciones, clientes, operarios, stock, gastos, compras, servicios, turnos] = await Promise.all([
    supabase.from("reparaciones").select("*").eq("user_id", uid).order("created_at", { ascending: false }),
    supabase.from("clientes").select("*").eq("user_id", uid).order("created_at", { ascending: false }),
    supabase.from("operarios").select("*").eq("user_id", uid),
    supabase.from("stock").select("*").eq("user_id", uid),
    supabase.from("gastos").select("*").eq("user_id", uid).order("fecha", { ascending: false }),
    supabase.from("compras").select("*").eq("user_id", uid).order("created_at", { ascending: true }),
    supabase.from("servicios").select("*").eq("user_id", uid).order("orden"),
    supabase.from("turnos").select("*").eq("user_id", uid).gte("inicio", new Date(Date.now() - 2 * 86400000).toISOString()).order("inicio"),
  ])
  return { reparaciones, clientes, operarios, stock, gastos, compras, servicios, turnos }
}
