import { supabase } from "../supabase.js"
export const leerAvisos = () => supabase.from("avisos").select("id,nivel,titulo,texto,tab,created_at,leido").order("id", { ascending: false }).limit(40)
export const marcarLeidos = ids => supabase.from("avisos").update({ leido: new Date().toISOString() }).in("id", ids).is("leido", null)

export const puedePush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
export const esIphone = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
export const instalada = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true
const aBytes = t => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0))
export const registrarSW = () => puedePush() ? navigator.serviceWorker.register("/sw.js").catch(() => null) : null
const mandar = s => { const j = s.toJSON(); return supabase.rpc("guardar_dispositivo", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }) }

// Pide el permiso y anota este dispositivo. Tiene que llamarse desde un toque de la persona
export async function activarPush() {
  if (await Notification.requestPermission() !== "granted") return { error: "bloqueado" }
  const reg = await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready
  const { data, error } = await supabase.functions.invoke("avisar", { body: { accion: "clave" } })
  if (error || !data?.publica) return { error: "servidor" }
  let s = await reg.pushManager.getSubscription()
  const igual = s && btoa(String.fromCharCode(...new Uint8Array(s.options.applicationServerKey || []))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") === data.publica
  if (s && !igual) { await s.unsubscribe(); s = null }
  s ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(data.publica) })
  const r = await mandar(s)
  return r.error ? { error: "servidor" } : { ok: true }
}
// Al abrir el panel: si este dispositivo ya aceptó, queda a nombre de quien entró
export async function renovarPush() {
  if (!puedePush() || Notification.permission !== "granted") return false
  const s = await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription()
  if (!s) return false
  return !(await mandar(s)).error
}
// Al salir de la cuenta, este dispositivo deja de recibir los avisos de esa persona
export async function soltarPush() {
  try { const s = puedePush() && await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription(); if (s) { await supabase.rpc("quitar_dispositivo", { p_endpoint: s.endpoint }); await s.unsubscribe() } } catch { /* igual se cierra la sesión */ }
}
