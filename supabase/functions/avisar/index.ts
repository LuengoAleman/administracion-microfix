// Función "avisar": manda las notificaciones pendientes a los celulares y computadoras del equipo.
// La despierta la base cuando hay un aviso nuevo. No recibe datos: los lee de la base, así que llamarla de más no hace nada.
// Las claves de envío las crea ella sola la primera vez y quedan en la base, donde solo ella las lee.
import { createClient } from "npm:@supabase/supabase-js@2"
import webpush from "npm:web-push@3.6.7"

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" }
const responder = (estado: number, cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...cors, "Content-Type": "application/json" } })
const clave = (vieja: string, nueva: string) => Deno.env.get(vieja) ?? JSON.parse(Deno.env.get(nueva) ?? "{}").default
type Envio = { id: number; nivel: string; titulo: string; texto: string; tab: string; endpoint: string; p256dh: string; auth: string }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors })
  if (req.method !== "POST") return responder(405, { error: "Método no permitido" })
  const base = createClient(Deno.env.get("SUPABASE_URL")!, clave("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEYS"), { auth: { persistSession: false, autoRefreshToken: false } })
  try {
    const pedido = await req.json().catch(() => ({}))
    let { data: k, error } = await base.rpc("push_claves")
    if (error) throw error
    if (!k) {
      const n = webpush.generateVAPIDKeys()
      ;({ data: k, error } = await base.rpc("push_claves", { p_publica: n.publicKey, p_privada: n.privateKey }))
      if (error) throw error
    }
    if (pedido.accion === "clave") return responder(200, { publica: k.publica })
    const { data: lista, error: e } = await base.rpc("push_pendientes")
    if (e) throw e
    const vencidos: string[] = []
    let enviados = 0
    await Promise.all((lista as Envio[]).map(async (a) => {
      try {
        const urgente = a.nivel === "urgente"
        const r = webpush.generateRequestDetails({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify({ id: a.id, nivel: a.nivel, titulo: a.titulo, texto: a.texto, tab: a.tab }),
          { vapidDetails: { subject: "https://administracion-microfix.vercel.app", publicKey: k.publica, privateKey: k.privada }, TTL: urgente ? 3600 : 14400, urgency: urgente ? "high" : "normal" })
        const { "Content-Length": _, ...headers } = r.headers as Record<string, string>
        const x = await fetch(r.endpoint, { method: "POST", headers, body: new Uint8Array(r.body as Uint8Array), redirect: "error", signal: AbortSignal.timeout(10000) })
        await x.body?.cancel()
        if (x.ok) enviados++
        else if (x.status === 404 || x.status === 410) vencidos.push(a.endpoint)
        else console.error("push", x.status)
      } catch (err) { console.error("push", err instanceof Error ? err.message : err) }
    }))
    if (vencidos.length) await base.rpc("push_vencidos", { p_endpoints: vencidos })
    return responder(200, { enviados })
  } catch (err) {
    console.error(err)
    return responder(500, { error: "No se pudieron mandar los avisos." })
  }
})
