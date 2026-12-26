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
export const mapa = d => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(d)}`
