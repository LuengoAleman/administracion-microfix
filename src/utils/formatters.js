export const fmtMoney = n => `$${Number(n || 0).toLocaleString("es-AR")}`
export const fmtDate = d => d ? new Date(`${d}T12:00:00`).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "—"
// Fecha de Argentina (antes usaba la hora universal y después de las 21 h daba el día siguiente)
export const today = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" })
export const linkConsulta = () => `${window.location.origin}/?estado`
export const linkOrden = r => `${window.location.origin}/?o=${r.codigo}`
export const waLink = (phone, message) => `https://wa.me/549${String(phone || "").replace(/\D/g, "")}?text=${encodeURIComponent(message)}`
export const mailLink = (email, subject, body) => `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
