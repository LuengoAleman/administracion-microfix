// El ingreso cuenta en el mes en que se ENTREGA el equipo, no en el que entró.
export const fechaCobro = r => r.fecha_entrega || r.fecha
export function getFinanceStats(reps, gastos, month) {
  const mesReps = reps.filter(r => (r.estado === "Entregado" ? fechaCobro(r) : r.fecha)?.startsWith(month))
  const entregadas = mesReps.filter(r => r.estado === "Entregado")
  const ingresos = entregadas.reduce((a, r) => a + (r.precio_total || 0), 0)
  const costoRep = entregadas.reduce((a, r) => a + (r.costo_pieza || 0), 0)
  const mesGas = gastos.filter(g => g.fecha?.startsWith(month))
  // Los repuestos ya se restan en la orden entregada: acá solo se informan, para no restarlos dos veces.
  const comprasRepuestos = mesGas.filter(g => g.categoria === "Repuesto").reduce((a, g) => a + (g.monto || 0), 0)
  const totalGas = mesGas.reduce((a, g) => a + (g.monto || 0), 0) - comprasRepuestos
  return { mesReps, mesGas, ingresos, costoRep, totalGas, comprasRepuestos, gananciaBruta: ingresos - costoRep, gananciaNeta: ingresos - costoRep - totalGas }
}
