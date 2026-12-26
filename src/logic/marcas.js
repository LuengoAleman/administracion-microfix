// Daños que se marcan sobre la foto de ingreso. Las medidas van de 0 a 1 para que sirvan en cualquier pantalla.
export const TIPOS_MARCA = { Roto: "#ff4d6d", Rayado: "#ffb020", Golpe: "#ff7ae0", "Falta pieza": "#7fb0ff", Mancha: "#35d07f", Otro: "#ffffff" }
const acotar = (n, min, max) => Math.min(max, Math.max(min, n))
// Tocar deja un círculo; arrastrar marca toda la zona
export function armarMarca(a, b, tipo) {
  const w = Math.abs(a.x - b.x), h = Math.abs(a.y - b.y), toque = w < .03 && h < .03
  const W = toque ? .12 : Math.max(w, .05), H = toque ? .12 : Math.max(h, .05)
  const x = acotar(toque ? a.x - W / 2 : Math.min(a.x, b.x), 0, 1 - W), y = acotar(toque ? a.y - H / 2 : Math.min(a.y, b.y), 0, 1 - H)
  return Object.fromEntries(Object.entries({ x, y, w: W, h: H }).map(([k, v]) => [k, Math.round(v * 1000) / 1000]).concat([["tipo", tipo], ["nota", ""]]))
}
const una = m => m.tipo === "Otro" ? m.nota?.trim() || "Otro" : [m.tipo, m.nota?.trim()].filter(Boolean).join(": ")
export const CARA = { frente: "Frente", dorso: "Dorso" }
// Texto para la orden impresa y el PDF
export const resumenMarcas = fotos => ["frente", "dorso"].map(c => {
  const l = fotos.filter(f => f.cara === c && (!f.momento || f.momento === "ingreso")).flatMap(f => f.marcas || [])
  return l.length ? `${CARA[c]}: ${l.map(una).join(", ")}` : ""
}).filter(Boolean).join(". ")
