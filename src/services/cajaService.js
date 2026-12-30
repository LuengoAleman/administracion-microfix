import { supabase } from "../supabase.js"
export const registrarCaja = ({ tipo = "Ingreso", monto, medio, concepto, reparacion = null, categoria = null }) => supabase.rpc("registrar_caja", { p_tipo: tipo, p_monto: Number(monto), p_medio: medio, p_concepto: concepto, p_reparacion: reparacion, p_categoria: categoria })
export const anularCaja = (id, motivo) => supabase.rpc("anular_caja", { p_cobro: id, p_motivo: motivo })
export const cerrarCaja = (contado, fondo, nota) => supabase.rpc("cerrar_caja", { p_contado: Number(contado), p_fondo: Number(fondo) || 0, p_nota: nota })
export const listarCaja = () => supabase.from("cobros").select("*").gte("created_at", new Date(Date.now() - 31 * 86400000).toISOString()).order("created_at", { ascending: false })
export const listarCierres = () => supabase.from("cierres").select("*").order("created_at", { ascending: false }).limit(60)
// Repuestos
export const entregarStock = (stock, operario, reparacion) => supabase.rpc("entregar_stock", { p_stock: stock, p_operario: operario, p_reparacion: reparacion || null })
export const usarScrap = (reparacion, pieza, donante, placa) => supabase.rpc("usar_scrap", { p_reparacion: reparacion, p_pieza: pieza, p_donante: donante, p_placa: placa || null })
export const stockScrap = () => supabase.rpc("stock_scrap")
export const guardarPlaca = p => supabase.rpc("guardar_placa", { p_id: p.id || null, p_modelo: p.modelo, p_nota: p.nota || "", p_agotada: !!p.agotada })
export const cerrarRepuesto = (id, usado, motivo = null) => supabase.rpc("cerrar_repuesto", { p_entrega: id, p_usado: usado, p_motivo: motivo })
export const recibirDevolucion = (id, sano, nota = null) => supabase.rpc("recibir_devolucion", { p_entrega: id, p_sano: sano, p_nota: nota })
