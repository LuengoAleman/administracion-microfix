import { getFinanceStats } from "./finanzas.js"
import { isLowStock } from "./stock.js"

export function getDashboardStats(reps, clients, stock, gastos, month) {
  const activas = reps.filter(r => r.estado !== "Entregado" && r.estado !== "Sin solución")
  const listos = reps.filter(r => r.estado === "Listo")
  const { ingresos, costoRep, totalGas, gananciaNeta: ganancia } = getFinanceStats(reps, gastos, month)
  const stockBajo = stock.filter(isLowStock)
  return { activas, listos, ingresos, costoRep, totalGas, ganancia, stockBajo, clientsCount: clients.length }
}
