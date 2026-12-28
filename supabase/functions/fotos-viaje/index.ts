// Función "fotos-viaje": le da al cliente, con el link de su orden, las fotos del mensajero o las de ingreso para el PDF.
// Las fotos son privadas: con el código de la orden se arma un enlace que vence en 10 minutos.
import { createClient } from "npm:@supabase/supabase-js@2"
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" }
const responder = (estado: number, cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...cors, "Content-Type": "application/json" } })
const clave = (vieja: string, nueva: string) => Deno.env.get(vieja) ?? JSON.parse(Deno.env.get(nueva) ?? "{}").default
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors })
  if (req.method !== "POST") return responder(405, { error: "Método no permitido" })
  try {
    const { codigo, que } = await req.json().catch(() => ({}))
    if (typeof codigo !== "string" || !/^[0-9a-f]{32}$/.test(codigo)) return responder(400, { error: "Orden no válida" })
    const base = createClient(Deno.env.get("SUPABASE_URL")!, clave("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEYS"), { auth: { persistSession: false, autoRefreshToken: false } })
    if (que === "ingreso") {
      const { data: l, error: mal } = await base.rpc("fotos_orden", { p_codigo: codigo })
      if (mal) throw mal
      const fotos = await Promise.all((l as Record<string, any>[]).map(async (f) => ({ cara: f.cara, marcas: f.marcas, url: (await base.storage.from(f.deposito === "viajes" ? "viajes" : "equipos").createSignedUrl(f.ruta, 600)).data?.signedUrl })))
      return responder(200, { fotos: fotos.filter((f) => f.url) })
    }
    const { data, error } = await base.rpc("fotos_viaje", { p_codigo: codigo })
    if (error) throw error
    const filas = (data as Record<string, string>[]).flatMap((v) => ["frente", "dorso", "fachada"].filter((c) => v[c]).map((c) => ({ viaje: v.viaje, cara: c, ruta: v[c] })))
    if (!filas.length) return responder(200, { fotos: [] })
    const { data: firmas, error: e } = await base.storage.from("viajes").createSignedUrls(filas.map((f) => f.ruta), 600)
    if (e) throw e
    return responder(200, { fotos: filas.map((f, i) => ({ viaje: f.viaje, cara: f.cara, url: firmas[i]?.signedUrl })).filter((f) => f.url) })
  } catch (err) {
    console.error(err)
    return responder(500, { error: "No pudimos abrir las fotos." })
  }
})
