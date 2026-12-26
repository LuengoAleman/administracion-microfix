import { diasDesde } from "./areas.js"
export const MEDIOS = ["Efectivo", "Transferencia", "Mercado Pago", "Débito", "Crédito", "Otro"]
export const DIAS_REPUESTO = 2
// Repuestos que piden atención: sin aclarar hace días, o esperando que recepción los reciba
export const sinCerrar = entregas => entregas.filter(e => e.estado === "Entregado" || e.estado === "A devolver")
export const demorado = (e, ahora) => (e.estado === "Entregado" || e.estado === "A devolver") && diasDesde(e.created_at, ahora) >= DIAS_REPUESTO
export const saldoDe = (r, pagos) => Math.max(0, (Number(r.precio_total) || 0) - (pagos[r.id] || 0))
export const conDeuda = (reps, pagos) => reps.filter(r => r.estado === "Entregado" && pagos[r.id] > 0 && saldoDe(r, pagos) > 0)
export function totalesCaja(movs) {
  const porMedio = {}
  for (const m of movs) if (!m.anulado) porMedio[m.medio] = (porMedio[m.medio] || 0) + (m.tipo === "Ingreso" ? 1 : -1) * Number(m.monto)
  return { porMedio, efectivo: porMedio.Efectivo || 0, total: Object.values(porMedio).reduce((a, b) => a + b, 0) }
}
