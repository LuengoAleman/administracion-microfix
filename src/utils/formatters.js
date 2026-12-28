import { enlace } from "../config/taller.js"
export const primerNombre = t => (/[^\s,.;]+/.exec(String(t || "")) || [""])[0]
export const fmtMoney = n => `$${Number(n || 0).toLocaleString("es-AR")}`
export const fmtDate = d => d ? new Date(`${d}T12:00:00`).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "—"
// Fecha de Argentina (antes usaba la hora universal y después de las 21 h daba el día siguiente)
export const today = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" })
export const fmtTurno = d => { const t = new Date(d).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hour12: false }); return t[0].toUpperCase() + t.slice(1) + " h" }
export const diaDe = d => new Date(d).toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" })
export const horaDe = d => new Date(d).toLocaleTimeString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", hour: "2-digit", minute: "2-digit", hour12: false })
const horaCorta = d => horaDe(d).replace(":00", "").replace(/^0/, "")
export const fmtDia = d => { const t = new Date(d).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", weekday: "long", day: "numeric", month: "long" }).replace(",", ""); return t[0].toUpperCase() + t.slice(1) }
export const fmtFranja = (desde, hasta) => `${fmtDia(desde)}, de ${horaCorta(desde)} a\u00a0${horaCorta(hasta)}\u00a0h`
export const linkConsulta = () => enlace("estado")
export const linkOrden = r => enlace(`o=${r.codigo}`)
export const waLink = (phone, message) => `https://wa.me/549${String(phone || "").replace(/\D/g, "")}?text=${encodeURIComponent(message)}`
export const mailLink = (email, subject, body) => `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
