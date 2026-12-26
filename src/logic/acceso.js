export const ROLES = { tecnico: "Técnico", asistente: "Asistente", administrador: "Administrador", gerente: "Gerente" }
export const esAdmin = rol => rol === "administrador" || rol === "gerente"
export const gestionaCompras = rol => rol === "asistente" || esAdmin(rol)
// Pantalla con la que empieza cada uno
export const inicioDe = rol => rol === "tecnico" ? "tareas" : rol === "asistente" ? "ingreso" : "dashboard"
export const puedeVer = (tab, rol) => tab === "finanzas" ? esAdmin(rol) : tab === "equipo" ? rol === "gerente" : true

export function problemaClave(clave, repetida) {
  if (clave.length < 10) return "Usá al menos 10 caracteres."
  if (!/[a-z]/i.test(clave) || !/\d/.test(clave)) return "Combiná letras y números."
  if (/microfix|123456|contrase|password/i.test(clave)) return "Es fácil de adivinar. Probá con otra."
  if (clave !== repetida) return "Las dos contraseñas no coinciden."
  return ""
}
// Celular argentino en formato internacional: 11 2345-6789 -> +5491123456789
export function celularInternacional(t) {
  const d = String(t || "").replace(/\D/g, "").replace(/^0/, "")
  if (d.length === 10) return `+549${d}`
  if (/^549\d{10}$/.test(d)) return `+${d}`
  if (/^54\d{10}$/.test(d)) return `+549${d.slice(2)}`
  return ""
}
export function textoAuth(error) {
  const c = error?.code || "", m = error?.message || ""
  if (c === "invalid_credentials") return "Usuario o contraseña incorrectos."
  if (error?.status === 429 || /rate limit|security purposes/i.test(m)) return "Hubo muchos intentos. Esperá unos minutos."
  if (c === "same_password") return "Esa es tu contraseña actual. Elegí otra."
  if (c === "weak_password") return "La contraseña es muy débil o ya se filtró en internet. Elegí otra."
  if (c === "otp_expired" || c === "mfa_verification_failed") return "El código no es correcto o venció."
  if (c === "phone_exists" || c === "email_exists") return "Ese dato ya lo usa otra cuenta."
  if (/fetch|network/i.test(m)) return "No hay conexión. Revisá internet."
  return `No se pudo completar: ${m || "error desconocido"}`
}
