// Palabras del taller que el dictado suele escribir separadas o mal
const TALLER = [[/pe eme i ce|pe eme y ce|p ?m ?i ?c|pemic|pe mic|pi mic/, "PMIC"], [/ve bus|v bus|be bus|vebus|vbus/, "VBUS"], [/efe pe ce|f ?p ?c/, "FPC"], [/be ge a|b ?g ?a/, "BGA"], [/de efe u|d ?f ?u/, "DFU"], [/i ce de carga|y ce de carga|i ?c de carga/, "IC de carga"], [/ic|y ce|i ce/, "IC"], [/escrap/, "scrap"], [/usb|u ese be/, "USB"], [/imei|i mei/, "IMEI"], [/aifon|ai fon|iphone/, "iPhone"]]
  .map(([r, a]) => [new RegExp(`(?<![\\p{L}\\d])(?:${r.source})(?![\\p{L}\\d])`, "giu"), a])
export function corregirDictado(texto) {
  const t = TALLER.reduce((x, [r, a]) => x.replace(r, a), String(texto || "").replace(/\s+/g, " ").trim())
  return t && t[0].toUpperCase() + t.slice(1)
}
// Cada pausa al hablar cierra una frase: queda con punto y la siguiente arranca con mayúscula
export const juntarFrases = (antes, ahora) => {
  const a = String(antes || "").trim(), b = String(ahora || "").trim()
  if (!a || !b) return a || b
  return `${a}${/[.,;:!?…]$/.test(a) ? "" : "."} ${/[,;:]$/.test(a) ? b : b[0].toUpperCase() + b.slice(1)}`
}
// Comas que en castellano van casi siempre. Es gratis y anda sin internet
const baja = p => /^\p{Lu}\p{Ll}+$/u.test(p) ? p.toLowerCase() : p // «Seguiremos» sí; «PMIC» no
const VEZ = /([.!?,;:]?)(^|\s+)(una vez (?:finalizado|terminado|reparado|cambiado|listo)),?\s+([\p{L}\d]+)/giu
const INICIO = /(^|[.!?]\s+)(en este caso|por ahora|además|por último|por lo tanto)\s+([\p{L}\d]+)/giu
const MEDIO = /\s*,?\s+(mejor dicho|es decir|o sea|por ejemplo)\s*,?\s+([\p{L}\d]+)/giu
const ANTES = /(?<=[\p{L}\d])\s+(pero|aunque|así que)\s+/giu
export const comasComunes = t => String(t || "").trim()
  .replace(VEZ, (_, p, e, v, sig) => /[,;:]/.test(p) ? `${p} ${v.toLowerCase()}, ${baja(sig)}` : `${e ? (p || ".") + " " : ""}Una${v.slice(3).toLowerCase()}, ${baja(sig)}`)
  .replace(INICIO, (_, p, v, sig) => `${p}${v}, ${baja(sig)}`).replace(MEDIO, (_, v, sig) => `, ${v.toLowerCase()}, ${baja(sig)}`).replace(ANTES, (_, v) => `, ${v.toLowerCase()} `)
export const juntar = (...partes) => partes.map(p => String(p || "").trim()).filter(Boolean).join(" ")
// La base guarda hasta 500 letras por novedad: una más larga se guarda en partes, sin cortar palabras
export function enPartes(texto, max = 500) {
  const partes = []; let t = String(texto || "").trim()
  while (t.length > max) { const c = t.lastIndexOf(" ", max), n = c > 0 ? c : max; partes.push(t.slice(0, n).trim()); t = t.slice(n).trim() }
  return t ? [...partes, t] : partes
}
export const ERROR_MICROFONO = { "not-allowed": "El micrófono está bloqueado. Tocá el candado junto a la dirección y permitilo.", "service-not-allowed": "Este teléfono no deja dictar acá. Usá el micrófono del teclado.", "audio-capture": "No encontramos un micrófono.", network: "El dictado necesita internet.", "language-not-supported": "El dictado en español no está disponible en este navegador." }
export const SIN_DICTADO = "Este navegador no dicta solo. Tocá el recuadro y usá el micrófono del teclado."
// Novedades de una orden, de la primera a la última, para armar el diagnóstico sin volver a escribir
export const textoNovedades = (avances, orden) => avances.filter(a => a.reparacion_id === orden && a.tipo === "nota" && a.texto).sort((a, b) => a.id - b.id).map(a => a.texto.trim().replace(/[.\s]+$/, "")).join(". ")
