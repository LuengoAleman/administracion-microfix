// Cómo viaja el equipo. Se guarda junto a la dirección: "Retirar y entregar: Calle 123"
export const ENVIOS = { ambos: ["🛵 Que lo pasen a buscar y me lo traigan", "Retirar y entregar"], retiro: ["📤 Solo que lo pasen a buscar", "Retirar"], entrega: ["📥 Lo llevo yo y me lo traen", "Entregar"] }
export const armarEnvio = (modo, direccion) => ENVIOS[modo] && direccion.trim() ? `${ENVIOS[modo][1]}: ${direccion.trim()}` : ""
export function leerEnvio(texto) {
  if (!texto) return null
  const m = /^(Retirar y entregar|Retirar|Entregar): ([\s\S]+)$/.exec(texto)
  return m ? { que: m[1], direccion: m[2], entrega: m[1] !== "Retirar", retiro: m[1] !== "Entregar" } : { que: "Retirar", direccion: texto, entrega: false, retiro: true }
}
const MARCA = "🛵 Entregar a domicilio: "
export const notaEntrega = texto => { const e = leerEnvio(texto); return e?.entrega ? MARCA + e.direccion : "" }
export const entregaDe = r => (r.notas || "").split("\n").find(l => l.startsWith(MARCA))?.slice(MARCA.length) || ""
export const distancia = d => `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent("Estación Ezpeleta, Quilmes, Buenos Aires")}&destination=${encodeURIComponent(d)}`
export const mapa = d => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(d)}`
// Salidas hasta mañana a la noche, y lo que quedó atrasado
export function recorridos(turnos, reps, ahora = Date.now()) {
  const g = {}, tope = ahora + 36 * 3600000
  const sumar = (desde, hasta, p) => { if (desde && new Date(desde).getTime() < tope) (g[new Date(desde).getTime()] ||= { desde, hasta, paradas: [] }).paradas.push(p) }
  for (const t of turnos) {
    if (!t.retiro) continue
    const rep = reps.find(r => r.id === t.reparacion_id)
    if (t.estado === "Confirmado") sumar(t.retira_desde, t.retira_hasta, { t, que: "retiro" })
    if (["Confirmado", "Cumplido"].includes(t.estado) && rep?.estado !== "Entregado") sumar(t.entrega_desde, t.entrega_hasta, { t, que: "entrega", rep, lista: ["Listo", "Listo para retirar", "Cliente notificado", "Sin solución"].includes(rep?.estado) })
  }
  return Object.values(g).map(s => ({ ...s, atrasado: new Date(s.hasta).getTime() < ahora })).sort((a, b) => new Date(a.desde) - new Date(b.desde))
}
export function rutaCompleta(paradas) {
  const d = [...new Set(paradas.map(p => leerEnvio(p.t.retiro).direccion))]
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(d.at(-1))}${d.length > 1 ? `&waypoints=${encodeURIComponent(d.slice(0, -1).join("|"))}` : ""}`
}
