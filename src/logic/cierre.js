import { diasDesde } from "./areas.js"
export const MEDIOS = ["Efectivo", "Transferencia", "Mercado Pago", "Débito", "Crédito", "Otro"]
export const DIAS_REPUESTO = 2
// Repuestos que piden atención: sin aclarar hace días, o esperando que recepción los reciba
export const sinCerrar = entregas => entregas.filter(e => e.estado === "Entregado" || e.estado === "A devolver")
export const demorado = (e, ahora) => (e.estado === "Entregado" || e.estado === "A devolver") && diasDesde(e.created_at, ahora) >= DIAS_REPUESTO
export const saldoDe = (r, pagos) => Math.max(0, (Number(r.precio_total) || 0) - (pagos[r.id] || 0))
// «45.000», «$ 45000» o «45.000,50» son plata en pesos enteros. Vacío o sin números: null
export function leerMonto(texto) { const d = String(texto ?? "").split(",")[0].replace(/\D/g, "").slice(0, 9); return d ? Number(d) : null }
// El monto es lo que paga el cliente por la reparación, con el repuesto incluido; el recargo por urgencia va aparte
export const conMonto = (r, monto) => ({ precio_mo: Math.max(0, monto - (Number(r.costo_pieza) || 0)), precio_total: monto + (Number(r.recargo) || 0) })
// Con el total puesto, la mano de obra es lo que queda después del repuesto y el recargo. Si se escribe la mano de obra, se suma
export function recalcular(orden, cambio) {
  const n = { ...orden, ...cambio }, num = k => Number(n[k]) || 0
  if ("precio_mo" in cambio) n.precio_total = num("costo_pieza") + num("precio_mo") + num("recargo")
  else if (("costo_pieza" in cambio || "precio_total" in cambio) && num("precio_total") > 0) n.precio_mo = Math.max(0, num("precio_total") - num("recargo") - num("costo_pieza"))
  return n
}
// Orden que debería tener precio y no lo tiene
export const sinPrecio = r => !(Number(r.precio_total) > 0) && !r.sin_reparacion && !r.irreparable && r.presupuesto_estado !== "Rechazado"
export const conDeuda = (reps, pagos) => reps.filter(r => r.estado === "Entregado" && pagos[r.id] > 0 && saldoDe(r, pagos) > 0)
export function totalesCaja(movs) {
  const porMedio = {}
  for (const m of movs) if (!m.anulado) porMedio[m.medio] = (porMedio[m.medio] || 0) + (m.tipo === "Ingreso" ? 1 : -1) * Number(m.monto)
  return { porMedio, efectivo: porMedio.Efectivo || 0, total: Object.values(porMedio).reduce((a, b) => a + b, 0) }
}
