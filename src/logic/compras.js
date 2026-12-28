import { consultarRepuesto, esCompatible } from "./repuestos.js"
import { primeroUrgente } from "./urgencia.js"
import { reglaTipo } from "./areas.js"
import { diaDe, fmtDate, today } from "../utils/formatters.js"

export const SIN_MODELO = "Modelo a confirmar"
export const compraAbierta = c => !["Recibido", "Cancelada"].includes(c.estado)
const abierta = compraAbierta
export const ESTADO_COMPRA = {
  Pendiente: { icono: "🛒", texto: "Falta comprar", color: "#ffb347" }, Pedido: { icono: "🚚", texto: "En camino", color: "#7fb0ff" }, "No se consigue": { icono: "🚫", texto: "Sin conseguir", color: "#ff8fa3" },
  Recibido: { icono: "✓", texto: "Recibido", color: "#35d07f" }, Cancelada: { icono: "✕", texto: "Cancelada", color: "#a3a9bf" },
}
export function llegadaDe(c, hoy = today()) {
  if (c.estado !== "Pedido") return { texto: "—" }
  if (!c.llega_el) return { texto: "Sin fecha", color: "#ffb347" }
  return c.llega_el < hoy ? { texto: `Atrasado: ${fmtDate(c.llega_el)}`, color: "#ff8fa3" } : c.llega_el === hoy ? { texto: "Llega hoy", color: "#35d07f" } : { texto: fmtDate(c.llega_el) }
}
export const compraDe = (t, compras) => compras.find(c => c.turno_id === t.id)
export const repuestoTurno = (t, stock, reps) => t.modelo === SIN_MODELO ? { estado: "faltan_datos" } : consultarRepuesto({ tipo: t.tipo, marca: t.marca, modelo: t.modelo, turno_id: t.id }, stock, reps)

// Aparta en el stock el repuesto de cada turno confirmado, así no se le promete a otro cliente
export function apartarParaTurnos(stock, turnos, compras) {
  const usos = {}
  for (const t of turnos.filter(t => t.estado === "Confirmado" && !t.reparacion_id && t.modelo !== SIN_MODELO && !compras.some(c => c.turno_id === t.id && abierta(c))).sort((a, b) => new Date(a.inicio) - new Date(b.inicio))) {
    const cat = reglaTipo(t.tipo)?.categoria
    const item = cat && stock.filter(s => s.categoria === cat && esCompatible(s, t.modelo)).sort((a, b) => (b.cantidad - (usos[b.id]?.length || 0)) - (a.cantidad - (usos[a.id]?.length || 0)))[0]
    if (item) (usos[item.id] ||= []).push(t.id)
  }
  return stock.map(s => usos[s.id] ? { ...s, turnos: usos[s.id] } : s)
}

// "comprar": el cliente ya se comprometió. "esperar": todavía puede decir que no. "reponer": es para el stock.
export function motivoCompra(c, { reps, turnos, pagos = {} }) {
  const r = reps.find(x => x.id === c.reparacion_id), t = turnos.find(x => x.id === c.turno_id)
  const para = t?.inicio || null
  if (r) {
    const quien = `${r.nro_orden} · ${r.cliente_nombre}`
    if (Number(pagos[r.id] ?? r.sena) > 0 || Number(r.sena) > 0) return { grupo: "comprar", texto: "Señada", quien, para }
    if (r.presupuesto_estado === "Aceptado") return { grupo: "comprar", texto: "Presupuesto aceptado", quien, para }
    if (r.estado === "En reparación") return { grupo: "comprar", texto: "En reparación", quien, para }
    return { grupo: "esperar", texto: "Sin seña ni presupuesto aceptado", quien, para }
  }
  if (t) {
    const quien = `Turno de ${t.cliente_nombre}`
    return ["Rechazado", "Cancelado", "No vino"].includes(t.estado) ? { grupo: "reponer", texto: "El turno se cayó: queda para stock", quien, para: null } : { grupo: "comprar", texto: t.sena > 0 ? "Turno señado" : "Turno confirmado", quien, para }
  }
  return { grupo: "reponer", texto: "Reponer stock", quien: "", para: null }
}
const ORDEN = { comprar: 0, reponer: 1, esperar: 2 }
export const comprasOrdenadas = (compras, datos) => compras.filter(abierta).map(c => ({ c, ...motivoCompra(c, datos) }))
  .sort((a, b) => primeroUrgente(c => !!c.urgente && abierta(c), f => f.c)(a, b) || ORDEN[a.grupo] - ORDEN[b.grupo] || (a.para ? new Date(a.para).getTime() : Infinity) - (b.para ? new Date(b.para).getTime() : Infinity) || new Date(a.c.created_at) - new Date(b.c.created_at) || 0)
export function cuandoHaceFalta(para, ahora = new Date()) {
  if (!para) return null
  const dias = Math.round((new Date(diaDe(para)) - new Date(today(ahora))) / 86400000)
  return { urgente: dias <= 1, texto: dias < 0 ? "ya hacía falta" : dias === 0 ? "para HOY" : dias === 1 ? "para MAÑANA" : `para dentro de ${dias} días` }
}
export const listaCompras = filas => filas.map(f => `• ${f.c.cantidad > 1 ? `${f.c.cantidad} × ` : ""}${f.c.descripcion}`).join("\n")
