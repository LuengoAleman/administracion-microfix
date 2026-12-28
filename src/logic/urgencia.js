import { compraAbierta } from "./compras.js"
const EN_TRABAJO = ["Ingresado", "Diagnosticando", "Presupuestado", "En reparación"]
export const MOTIVOS = ["Lo usa para trabajar", "Viaja", "Ya se demoró", "Pagó el servicio express", "Es del gremio"]
// Se apaga sola: deja de contar cuando el equipo está reparado o llega el repuesto
export const ordenUrgente = r => !!r?.urgente && EN_TRABAJO.includes(r.estado)
export const compraUrgente = c => !!c?.urgente && compraAbierta(c)
export const urgentesAbiertas = reps => reps.filter(ordenUrgente)
const hora = f => f ? new Date(f).getTime() : Infinity
// Urgentes primero y, entre ellas, la que vence antes
export const primeroUrgente = (es, x = v => v) => (a, b) => es(x(b)) - es(x(a)) || (es(x(a)) ? hora(x(a).urgente_hasta) - hora(x(b).urgente_hasta) || 0 : 0)
export function restante(hasta, ahora = Date.now()) {
  if (!hasta) return ""
  const m = Math.round((new Date(hasta).getTime() - ahora) / 60000)
  if (m < 0) return "se pasó la hora"
  return m < 60 ? `quedan ${m} min` : m < 2880 ? `quedan ${Math.floor(m / 60)} h${m % 60 && m < 360 ? ` ${m % 60} min` : ""}` : `quedan ${Math.floor(m / 1440)} días`
}
