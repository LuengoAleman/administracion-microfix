import { MODULO_DE, usa } from "./versiones.js"
export const ROLES = { tecnico: "Técnico", asistente: "Asistente", stock: "Encargado de stock", mensajero: "Mensajero", administrador: "Administrador", gerente: "Gerente" }

// Poderes que el gerente le da o le saca a cada persona. La base controla los mismos (supabase/permisos.sql).
export const PERMISOS = {
  recepcion: ["➕ Recepción", "Ingresar equipos, ver clientes y todas las órdenes"],
  turnos: ["📅 Turnos", "Revisar señas y confirmar turnos"],
  compras: ["🛒 Compras", "Pedir, recibir y entregar repuestos"],
  stock: ["📦 Stock", "Cambiar cantidades y costos"],
  caja: ["💵 Caja", "Cobrar y cerrar su propia caja"],
  general: ["⚡ Tablero general", "Ver el trabajo de todas las áreas"],
  finanzas: ["💰 Finanzas", "Ver ingresos, ganancias y gastos"],
  envios: ["🛵 Envíos", "Retirar y entregar equipos, y buscar repuestos"],
  administrar: ["🗂️ Administrar", "Operarios y borrar registros"],
}
const TODOS = Object.keys(PERMISOS)
export const PERMISOS_ROL = { gerente: TODOS, administrador: TODOS, asistente: ["recepcion", "turnos", "compras", "caja", "envios"], stock: ["compras", "stock"], mensajero: ["envios"], tecnico: [] }
export const permisosDe = p => p.rol === "gerente" ? TODOS : p.permisos || PERMISOS_ROL[p.rol] || []
export const puede = (perfil, permiso) => permisosDe(perfil).includes(permiso)

// Ponerle precio a una orden: quien atiende o administración. La base controla lo mismo (quien_pone_precio.sql)
export const ponePrecios = perfil => puede(perfil, "recepcion") || puede(perfil, "administrar")

const PESTANA = { ingreso: "recepcion", clients: "recepcion", reps: "recepcion", agenda: "turnos", guardia: "turnos", compras: "compras", dashboard: "general", finanzas: "finanzas", ops: "administrar" }
export function puedeVer(tab, perfil) {
  // El taller eligió no usar esa función
  if (MODULO_DE[tab] && !usa(perfil, MODULO_DE[tab])) return false
  if (tab === "versiones") return perfil.rol === "gerente"
  if (tab === "cuenta" || tab === "stock" || tab === "guia" || tab === "ayuda") return true // el stock se ve; cambiarlo necesita permiso
  if (tab === "config" || tab === "equipo" || tab === "empresa") return perfil.rol === "gerente"
  if (tab === "tareas") return !!perfil.operario_id || perfil.rol === "tecnico" || puede(perfil, "general")
  if (tab === "caja") return puede(perfil, "caja") || puede(perfil, "finanzas")
  if (tab === "envios") return puede(perfil, "envios") || puede(perfil, "turnos") || puede(perfil, "recepcion")
  return puede(perfil, PESTANA[tab])
}
// Pantalla con la que empieza cada uno
export const inicioDe = perfil => ({ tecnico: ["tareas"], asistente: ["ingreso"], stock: ["compras"], mensajero: ["envios"] }[perfil.rol] || []).concat("dashboard", "tareas", "ingreso", "agenda", "compras", "stock").find(t => puedeVer(t, perfil))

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
