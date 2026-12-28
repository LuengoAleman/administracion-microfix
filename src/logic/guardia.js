const PLAZO = 24 * 3600000, SIN_INFORME = ["Ingresado", "Diagnosticando", "En reparación"]
// Informes de los equipos que entraron por la guardia: se entregan dentro de las 24 h de recibidos
export function informesGuardia(turnos, reps, ahora = Date.now()) {
  const todos = turnos.filter(t => t.guardia && t.reparacion_id).map(t => reps.find(r => r.id === t.reparacion_id)).filter(Boolean)
    .map(r => { const vence = new Date(r.created_at).getTime() + PLAZO; return { r, vence: new Date(vence).toISOString(), horas: Math.floor((vence - ahora) / 3600000), debe: SIN_INFORME.includes(r.estado) && !r.info_cliente } })
    .sort((a, b) => new Date(a.vence) - new Date(b.vence))
  return { deben: todos.filter(x => x.debe), entregados: todos.filter(x => !x.debe).reverse() }
}
