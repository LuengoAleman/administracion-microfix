// Función "mercado-pago": arma el pago de una seña o de la guardia y confirma cuando se acredita.
// MP_ACCESS_TOKEN se carga en Supabase (Edge Functions > Secrets), nunca en la app.
// Al aviso de Mercado Pago no se le cree: siempre se vuelve a preguntar a su sistema si la orden está paga.
import { createClient } from "npm:@supabase/supabase-js@2"

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" }
const responder = (estado: number, cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...cors, "Content-Type": "application/json" } })
const clave = (vieja: string, nueva: string) => Deno.env.get(vieja) ?? JSON.parse(Deno.env.get(nueva) ?? "{}").default
const MP = Deno.env.get("MP_URL") ?? "https://api.mercadopago.com"
// Páginas a las que puede volver el cliente después de pagar
const SITIOS = ["https://administracion-microfix.vercel.app", "https://administracion-microfix-git-dev-microfix.vercel.app", ...(Deno.env.get("SITIOS") ?? "").split(",").map((s) => s.trim()).filter(Boolean)]

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors })
  if (req.method !== "POST") return responder(405, { error: "Método no permitido" })
  const token = Deno.env.get("MP_ACCESS_TOKEN")
  if (!token) return responder(503, { error: "Mercado Pago todavía no está conectado." })
  const base = createClient(Deno.env.get("SUPABASE_URL")!, clave("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEYS"), { auth: { persistSession: false, autoRefreshToken: false } })
  const mp = (ruta: string, opciones: RequestInit = {}) => fetch(`${MP}${ruta}`, { ...opciones, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(opciones.headers ?? {}) } })
  // Devuelve true solo si Mercado Pago dice que la orden está paga y acreditada
  async function acreditar(orden: string) {
    const r = await mp(`/v1/orders/${encodeURIComponent(orden)}`)
    if (!r.ok) return false
    const o = await r.json()
    if (o.status !== "processed" || (o.status_detail && o.status_detail !== "accredited")) return false
    const { data, error } = await base.rpc("mp_pagado", { p_orden: orden, p_monto: Number(o.total_paid_amount ?? o.total_amount) })
    if (error) throw error
    return data === true
  }
  try {
    const cuerpo = await req.json().catch(() => ({}))
    const aviso = cuerpo?.data?.id
    if (aviso) {
      if (/^[A-Za-z0-9]{5,64}$/.test(String(aviso))) await acreditar(String(aviso))
      return responder(200, { ok: true })
    }
    const codigo = String(cuerpo.codigo ?? "")
    if (!/^[0-9a-f]{32}$/.test(codigo)) return responder(400, { error: "Falta el código." })
    const { data: t, error } = await base.rpc("mp_datos", { p_codigo: codigo })
    if (error) throw error
    if (!t) return responder(404, { error: "No encontramos el pedido." })
    if (t.pagado) return responder(200, { pagado: true })
    if (cuerpo.accion === "verificar") return responder(200, { pagado: t.orden ? await acreditar(t.orden) : false })
    if (!t.pagable) return responder(409, { error: "Este pedido ya no se puede pagar por acá." })
    if (t.url) return responder(200, { url: t.url })
    const origen = req.headers.get("origin") ?? "", sitio = SITIOS.includes(origen) ? origen : SITIOS[0]
    const vuelta = `${sitio}/?${t.guardia ? "g" : "t"}=${codigo}&pago=mp`, monto = Number(t.monto).toFixed(2)
    const r = await mp("/v1/orders", { method: "POST", headers: { "X-Idempotency-Key": codigo }, body: JSON.stringify({
      type: "online", processing_mode: "manual", total_amount: monto, external_reference: codigo,
      items: [{ title: String(t.titulo).slice(0, 100), unit_price: monto, quantity: 1 }],
      config: { online: { success_url: vuelta, failure_url: vuelta, pending_url: vuelta, auto_return: "approved" } },
    }) })
    const o = await r.json().catch(() => ({}))
    if (!r.ok || !o.id || !o.checkout_url) { console.error("Mercado Pago", r.status, JSON.stringify(o).slice(0, 500)); return responder(502, { error: "Mercado Pago no respondió. Probá con transferencia." }) }
    const { error: e } = await base.rpc("mp_guardar", { p_codigo: codigo, p_orden: o.id, p_url: o.checkout_url })
    if (e) throw e
    return responder(200, { url: o.checkout_url })
  } catch (e) {
    console.error(e)
    return responder(500, { error: "No se pudo completar. Probá de nuevo." })
  }
})
