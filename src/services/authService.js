import { enlaceVencido, llegaPorCorreo, supabase } from "../supabase.js"
export { enlaceVencido, llegaPorCorreo }
export const RECUPERAR_POR_CELULAR = import.meta.env.VITE_RECUPERAR_POR_CELULAR === "si"
const inicio = () => `${window.location.origin}/`

export const getSession = () => supabase.auth.getSession()
export const onAuthStateChange = callback => supabase.auth.onAuthStateChange(callback)
export const signIn = (email, password) => supabase.auth.signInWithPassword({ email, password })
// Al salir deja de recibir trabajo. Si el aviso falla, igual sale
export async function signOut() { try { await supabase.rpc("marcar_salida") } catch { /* sin internet */ } return supabase.auth.signOut({ scope: "local" }) }
export const cerrarTodas = () => supabase.auth.signOut({ scope: "global" })
export const miPerfil = () => supabase.rpc("mi_perfil").maybeSingle()
export const misPermisos = () => supabase.rpc("mis_permisos")

// Recuperación
export const pedirCorreo = email => supabase.auth.resetPasswordForEmail(email, { redirectTo: inicio() })
export const pedirCodigoCelular = phone => supabase.auth.signInWithOtp({ phone, options: { shouldCreateUser: false } })
export const verificarCodigoCelular = (phone, token) => supabase.auth.verifyOtp({ phone, token, type: "sms" })
export async function guardarClave(password) {
  const res = await supabase.auth.updateUser({ password })
  // Si alguien había entrado con la clave vieja, queda afuera
  if (!res.error) await supabase.auth.signOut({ scope: "others" })
  return res
}

// Datos de la cuenta
export const cambiarCorreo = email => supabase.auth.updateUser({ email }, { emailRedirectTo: inicio() })
export const agregarCelular = phone => supabase.auth.updateUser({ phone })
export const confirmarCelular = (phone, token) => supabase.auth.verifyOtp({ phone, token, type: "phone_change" })

// Verificación en dos pasos
export async function faltaSegundoPaso() {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  return { falta: data?.nextLevel === "aal2" && data.currentLevel !== "aal2", error }
}
export const listarFactores = () => supabase.auth.mfa.listFactors()
export async function empezarSegundoPaso() {
  const { data } = await supabase.auth.mfa.listFactors()
  for (const f of data?.all || []) if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id })
  return supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Microfix", issuer: "Microfix" })
}
export const verificarSegundoPaso = (factorId, code) => supabase.auth.mfa.challengeAndVerify({ factorId, code })
export const quitarSegundoPaso = factorId => supabase.auth.mfa.unenroll({ factorId })
