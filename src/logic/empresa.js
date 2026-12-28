// Datos de la empresa que carga el gerente
const BASE_RED = { instagram: "https://www.instagram.com/", facebook: "https://www.facebook.com/", tiktok: "https://www.tiktok.com/@" }
const DOMINIO = { instagram: /(^|\.)instagram\.com$/, facebook: /(^|\.)(facebook|fb)\.com$/, tiktok: /(^|\.)tiktok\.com$/ }
// Acepta "@microfix_ar", "microfix_ar" o el enlace completo de esa red
export function linkRed(red, valor) {
  const v = String(valor || "").trim()
  if (!v) return ""
  if (/^(https?:\/\/|www\.)|\.com\//i.test(v)) {
    try { const u = new URL(/^https?:/i.test(v) ? v : `https://${v}`); return DOMINIO[red].test(u.hostname) ? u.href.replace(/^http:/, "https:") : "" } catch { return "" }
  }
  return BASE_RED[red] + encodeURIComponent(v.replace(/^@/, ""))
}
export function linkSeguro(valor) {
  const v = String(valor || "").trim()
  if (!v) return ""
  try { const u = new URL(/^[a-z]+:/i.test(v) ? v : `https://${v}`); return u.protocol === "https:" && u.hostname.includes(".") ? u.href : "" } catch { return "" }
}
export const cuitValido = t => {
  const d = String(t || "").replace(/\D/g, "")
  if (d.length !== 11) return false
  const r = 11 - [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((a, p, i) => a + p * d[i], 0) % 11
  return (r === 11 ? 0 : r === 10 ? 9 : r) === Number(d[10])
}
// Devuelve el primer problema, o vacío si se puede guardar
export function revisarEmpresa(f) {
  if (!f.nombre?.trim()) return "Falta el nombre de la empresa"
  if (f.telefono && f.telefono.replace(/\D/g, "").length !== 10) return "El WhatsApp va con código de área, sin 0 ni 15: 11 3109 0866"
  if (f.cuit && !cuitValido(f.cuit)) return "Revisá el CUIT: algún número no coincide"
  if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) return "Revisá el correo"
  for (const [k, n] of [["link_sena", "de la seña"], ["link_pago", "de pago"], ["web", "de la página web"]]) if (f[k]?.trim() && !linkSeguro(f[k])) return `El link ${n} tiene que empezar con https://`
  for (const k of Object.keys(BASE_RED)) if (f[k]?.trim() && !linkRed(k, f[k])) return `Revisá ${k[0].toUpperCase() + k.slice(1)}: poné el usuario o el enlace de esa red`
  return ""
}
export const contactoDe = n => [n.direccion, n.telefono && `WhatsApp ${n.telefono}`, n.horario].filter(Boolean)
const usuario = v => String(v).trim().replace(/^https?:\/\/(www\.)?[^/]+\/@?/i, "").replace(/^@/, "").replace(/[/?].*$/, "")
export const redesDe = n => [n.instagram && `Instagram @${usuario(n.instagram)}`, n.facebook && `Facebook ${usuario(n.facebook)}`, n.tiktok && `TikTok @${usuario(n.tiktok)}`, n.web?.replace(/^https?:\/\//, "").replace(/\/$/, ""), n.email].filter(Boolean)
export const fiscalDe = n => [n.titular_legal, n.cuit && `CUIT ${n.cuit}`, n.condicion_iva].filter(Boolean)
