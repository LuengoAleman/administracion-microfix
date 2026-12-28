// Colores del taller. El gerente elige el color de la marca y el fondo; acá se calcula el resto para que siempre se lea.
export const FONDOS = {
  noche: { nombre: "Azul noche", bg: "#0b0e14", surface: "#161a22", surface2: "#1c2030", border: "#252b3b", muted: "#7a8099", sub: "#a3a9bf", accent3: "#a58bff" },
  negro: { nombre: "Negro y gris", bg: "#0a0a0a", surface: "#171717", surface2: "#222222", border: "#3a3a3a", muted: "#8f8f8f", sub: "#b4b4b4", accent3: "#d0d0d0" },
  grafito: { nombre: "Grafito", bg: "#1b1c1e", surface: "#26282b", surface2: "#313338", border: "#474a50", muted: "#a0a3aa", sub: "#c0c2c8", accent3: "#dadce1" },
}
export const TEMA_BASE = { principal: "#00e5b4", fondo: "noche" }
export const PALETAS = [["Naranja y negro", { principal: "#ff7a00", fondo: "negro" }], ["Turquesa y noche", TEMA_BASE], ["Azul y grafito", { principal: "#4d9dff", fondo: "grafito" }], ["Rojo y negro", { principal: "#ff4848", fondo: "negro" }], ["Dorado y negro", { principal: "#e8b923", fondo: "negro" }], ["Verde y grafito", { principal: "#5ccb5f", fondo: "grafito" }], ["Violeta y noche", { principal: "#9d7bff", fondo: "noche" }], ["Rosa y negro", { principal: "#ff6fae", fondo: "negro" }]]
export const colorValido = c => /^#[0-9a-f]{6}$/i.test(c || "")
export const leerTema = t => colorValido(t?.principal) && FONDOS[t.fondo] ? { principal: t.principal.toLowerCase(), fondo: t.fondo } : TEMA_BASE
export const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
const hex = v => `#${v.map(n => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0")).join("")}`
export const mezclar = (a, b, k) => { const x = rgb(a), y = rgb(b); return hex(x.map((n, i) => n + (y[i] - n) * k)) }
const luz = c => rgb(c).map(n => { const v = n / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0)
export const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + .05) / (y + .05) }
// Aclara u oscurece lo justo para que se lea sobre ese fondo
export function legible(color, fondo, minimo = 4.5) {
  const hacia = luz(fondo) < .2 ? "#ffffff" : "#000000"
  for (let k = 0; k <= 1; k += .05) { const c = mezclar(color, hacia, k); if (contraste(c, fondo) >= minimo) return c }
  return hacia
}
export function tono(c) { const [r, g, b] = rgb(c), m = Math.max(r, g, b), n = m - Math.min(r, g, b); return !n ? -1 : ((m === r ? (g - b) / n : m === g ? 2 + (b - r) / n : 4 + (r - g) / n) * 60 + 360) % 360 }
export const coloresDe = tema => { const t = leerTema(tema), f = FONDOS[t.fondo]; return { ...f, principal: t.principal, accent: legible(t.principal, f.surface2), sobreBlanco: legible(t.principal, "#ffffff"), tinta: t.fondo === "noche" ? "#0b0e14" : t.fondo === "negro" ? "#141414" : "#26282b" } }
export function variablesDe(tema) {
  const t = leerTema(tema)
  if (t.principal === TEMA_BASE.principal && t.fondo === TEMA_BASE.fondo) return {}
  // Con una marca roja, naranja o amarilla, los avisos cambian de tono para no confundirse con ella
  const c = coloresDe(t), h = tono(t.principal), calida = h >= 0 && (h < 65 || h > 340), roja = h >= 0 && (h < 14 || h > 340)
  const web = legible(t.principal, c.tinta)
  return {
    ...Object.fromEntries(["bg", "surface", "surface2", "border", "muted", "sub", "accent", "accent3"].map(k => [`--c-${k}`, c[k]])),
    ...(calida ? { "--c-warn": h > 38 && h < 65 ? "#ffa94d" : "#ffd84d", "--c-accent2": roja ? "#ffa94d" : "#ff4d5e" } : {}),
    "--w-marca": web, "--w-tinta": c.tinta, "--w-papel": t.fondo === "noche" ? mezclar(t.principal, "#ffffff", .94) : "#f2f2f2", "--w-interior": mezclar(c.tinta, "#ffffff", .14), "--w-placa": mezclar(c.tinta, "#ffffff", .08), "--w-linea": mezclar(c.tinta, "#ffffff", .3), "--w-numero": legible(t.principal, "#ffffff", 3), "--w-suave": mezclar(c.tinta, "#ffffff", .7), ...(calida ? { "--w-resalte": "#ffd84d" } : {}),
  }
}
