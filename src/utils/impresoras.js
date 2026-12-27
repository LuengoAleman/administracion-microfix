// Cada computadora o celular recuerda sus impresoras, porque cada puesto puede tener otras.
// El navegador no puede ver qué impresoras hay: la persona dice de qué tipo son y elige cuál en la ventana de imprimir.
export const TIPOS = { termica: "Térmica (ticket)", laser: "Láser", tinta: "Tinta", no: "No imprimo: PDF o WhatsApp" }
export const HOJAS = { A4: "A4", letter: "Carta", A5: "A5 (media hoja)" }
export const TIPOS_ETIQUETA = { rollo: "Etiquetadora (rollo de etiquetas)", ticket: "La misma ticketera", hoja: "Hoja autoadhesiva, láser o tinta", mano: "A mano, con lapicera" }
export const ROLLOS = [[50, 30], [50, 25], [40, 30], [62, 29], [100, 50]]
// Medidas en mm: columnas, filas, ancho, alto, margen de arriba, margen izquierdo, separación entre columnas
export const PLANCHAS = {
  "3x8": { nombre: "24 por hoja (70 × 37 mm)", cols: 3, filas: 8, w: 70, h: 37, top: .5, left: 0, gap: 0 },
  "3x7": { nombre: "21 por hoja (63,5 × 38 mm)", cols: 3, filas: 7, w: 63.5, h: 38.1, top: 15.1, left: 7.2, gap: 2.5 },
  "2x7": { nombre: "14 por hoja (99 × 38 mm)", cols: 2, filas: 7, w: 99.1, h: 38.1, top: 15.1, left: 4.6, gap: 2.5 },
  "2x4": { nombre: "8 por hoja (105 × 74 mm)", cols: 2, filas: 4, w: 105, h: 74, top: .5, left: 0, gap: 0 },
}
export const BASE = { comprobante: { tipo: "termica", ancho: 80, papel: "A4", copias: 2 }, etiqueta: { tipo: "rollo", ancho: 50, alto: 30, plancha: "3x8", lugar: 0 } }
const CLAVE = "taller-impresoras", VIEJA = "microfix-impresora"
const entre = (v, min, max, si) => { const n = Number(v); return n >= min && n <= max ? n : si }
export function ordenar(v) {
  const c = { ...BASE.comprobante, ...v?.comprobante }, e = { ...BASE.etiqueta, ...v?.etiqueta }
  const plancha = PLANCHAS[e.plancha] ? e.plancha : "3x8", total = PLANCHAS[plancha].cols * PLANCHAS[plancha].filas
  return {
    comprobante: { tipo: TIPOS[c.tipo] ? c.tipo : "termica", ancho: entre(c.ancho, 30, 210, 80), papel: HOJAS[c.papel] ? c.papel : "A4", copias: Number(c.copias) === 1 ? 1 : 2 },
    etiqueta: { tipo: TIPOS_ETIQUETA[e.tipo] ? e.tipo : "rollo", ancho: entre(e.ancho, 20, 210, 50), alto: entre(e.alto, 15, 297, 30), plancha, lugar: Math.floor(entre(e.lugar, 0, total - 1, 0)) },
  }
}
// Lo que ya habían elegido antes se respeta
export function pasarVieja(o) {
  if (!o?.id) return null
  if (["58", "80", "otro"].includes(o.id)) return { comprobante: { tipo: "termica", ancho: o.id === "otro" ? o.ancho : Number(o.id) } }
  return { comprobante: { tipo: "laser", papel: { a4: "A4", carta: "letter", a5: "A5" }[o.id], copias: o.id === "a5" ? 1 : 2 } }
}
const leer = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
export const hayImpresoras = () => !!(leer(CLAVE) || leer(VIEJA))
export const leerImpresoras = () => ordenar(leer(CLAVE) || pasarVieja(leer(VIEJA)))
export function guardarImpresoras(v) { const n = ordenar(v); try { localStorage.setItem(CLAVE, JSON.stringify(n)) } catch { /* sin almacenamiento */ } return n }
// Medida de la etiqueta y dónde cae en la hoja
export function lugarEtiqueta(e, anchoTicket = 80) {
  if (e.tipo === "hoja") { const p = PLANCHAS[e.plancha], col = e.lugar % p.cols, fila = Math.floor(e.lugar / p.cols); return { pagina: "A4", w: p.w, h: p.h, x: p.left + col * (p.w + p.gap), y: p.top + fila * p.h, siguiente: (e.lugar + 1) % (p.cols * p.filas) } }
  if (e.tipo === "ticket") return { pagina: `${anchoTicket}mm 32mm`, w: anchoTicket, h: 32, x: 0, y: 0 }
  return { pagina: `${e.ancho}mm ${e.alto}mm`, w: e.ancho, h: e.alto, x: 0, y: 0 }
}
