import { supabase } from "../supabase.js"
import { conPresencia, enUso } from "../logic/presencia.js"
const hace = dias => new Date(Date.now() - dias * 86400000).toISOString()
export async function loadAdminData(uid) {
  const [reparaciones, clientes, operarios, stock, gastos, compras, servicios, turnos, reservas, entregas, pagos, precios, registros, arrepentimientos, tiposPropios, modelosPropios, trabajos, avances, tiempos, viajes, consultas, presentes] = await Promise.all([
    supabase.from("reparaciones").select("*").eq("user_id", uid).order("created_at", { ascending: false }),
    supabase.from("clientes").select("*").eq("user_id", uid).order("created_at", { ascending: false }),
    supabase.from("operarios").select("*").eq("user_id", uid),
    supabase.from("stock").select("*").eq("user_id", uid),
    supabase.from("gastos").select("*").eq("user_id", uid).order("fecha", { ascending: false }),
    supabase.from("compras").select("*").eq("user_id", uid).order("created_at", { ascending: true }),
    supabase.from("servicios").select("*").eq("user_id", uid).order("orden"),
    supabase.from("turnos").select("*").eq("user_id", uid).or(`inicio.gte.${hace(2)},entrega_desde.gte.${hace(7)}`).order("inicio"),
    supabase.rpc("reservas_stock"),
    supabase.from("entregas").select("*").eq("user_id", uid).order("created_at", { ascending: false }).limit(300),
    supabase.rpc("pagos_ordenes"),
    supabase.from("precios").select("*").eq("user_id", uid).order("marca").order("modelo").limit(5000),
    supabase.from("registros").select("*").eq("user_id", uid).eq("estado", "Pendiente").order("created_at"),
    supabase.from("arrepentimientos").select("*").eq("user_id", uid).eq("estado", "Pendiente").order("created_at"),
    supabase.from("tipos_propios").select("*").eq("user_id", uid).order("nombre"),
    supabase.from("modelos_propios").select("*").eq("user_id", uid).order("modelo").limit(5000),
    supabase.from("trabajos").select("*").eq("user_id", uid).or(`fin.is.null,inicio.gte.${hace(30)}`).order("inicio", { ascending: false }).limit(1000),
    supabase.from("avances").select("*").eq("user_id", uid).gte("created_at", hace(30)).order("id", { ascending: false }).limit(1000),
    supabase.rpc("tiempos_reales"),
    supabase.from("viajes").select("*").eq("user_id", uid).neq("estado", "Cancelado").or(`estado.in.(Pendiente,"En camino","Por aceptar",Objetado),created_at.gte.${hace(30)}`).order("created_at", { ascending: false }).limit(300),
    supabase.from("consultas").select("*").eq("user_id", uid).order("created_at", { ascending: false }).limit(500),
    supabase.rpc("presencia", { p_activo: enUso() }),
  ])
  if (operarios.data) operarios.data = conPresencia(operarios.data, presentes.data)
  // Total reservado en el taller, aunque la persona no vea esas órdenes
  if (stock.data && reservas.data) stock.data.forEach(s => { s.reservado_total = Number(reservas.data.find(r => r.stock_id === s.id)?.cantidad || 0) })
  return { reparaciones, clientes, operarios, stock, gastos, compras, servicios, turnos, reservas, entregas, pagos, precios, registros, arrepentimientos, tiposPropios, modelosPropios, trabajos, avances, tiempos, viajes, consultas }
}
