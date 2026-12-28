// Función "invitar": da de alta a alguien del equipo. Solo la puede usar un gerente.
// Corre en Supabase, nunca en el navegador: usa la clave secreta, que no debe estar en la app.
import { createClient } from "npm:@supabase/supabase-js@2"

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}
const responder = (estado: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...cors, "Content-Type": "application/json" } })
const clave = (vieja: string, nueva: string) => Deno.env.get(vieja) ?? JSON.parse(Deno.env.get(nueva) ?? "{}").default
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors })
  if (req.method !== "POST") return responder(405, { error: "Método no permitido" })
  try {
    const url = Deno.env.get("SUPABASE_URL")!
    const autorizacion = req.headers.get("Authorization") ?? ""
    // Se pregunta a la base quién es, con sus propios permisos (respeta bajas y verificación en dos pasos)
    const persona = createClient(url, clave("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEYS"), { ...sinSesion, global: { headers: { Authorization: autorizacion } } })
    const { data: perfil, error: errorPerfil } = await persona.rpc("mi_perfil").maybeSingle()
    if (errorPerfil || !perfil || (perfil as any).rol !== "gerente") return responder(403, { error: "Solo un gerente puede sumar personas." })

    const cuerpo = await req.json().catch(() => ({}))
    const email = String(cuerpo.email ?? "").trim().toLowerCase()
    const nombre = String(cuerpo.nombre ?? "").trim().slice(0, 80)
    const rol = String(cuerpo.rol ?? "")
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return responder(400, { error: "Revisá el correo." })
    if (!["tecnico", "asistente", "stock", "mensajero", "administrador", "gerente"].includes(rol)) return responder(400, { error: "Elegí un rol." })

    // Taller nuevo: solo lo puede sumar el dueño de la herramienta
    const taller = String(cuerpo.taller ?? "").trim().slice(0, 80), slug = String(cuerpo.slug ?? "").trim()
    if (taller) {
      const { data: guia } = await persona.rpc("mi_guia")
      if (!guia?.plataforma) return responder(403, { error: "Solo el dueño de la herramienta puede sumar talleres." })
      if (nombre.length < 2 || !/^[a-z0-9][a-z0-9-]{2,39}$/.test(slug)) return responder(400, { error: "Revisá el nombre del dueño y el del enlace." })
    }

    const admin = createClient(url, clave("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEYS"), sinSesion)
    const { data: ya } = await admin.from("equipo").select("id, user_id, activo").eq("email", email).maybeSingle()

    const { data: invitado, error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: req.headers.get("origin") ?? undefined })
    let userId = invitado?.user?.id
    let mensaje = "Invitación enviada por correo."
    if (error) {
      if (error.code !== "email_exists") {
        return responder(502, { error: /not authorized|sending|smtp/i.test(error.message)
          ? "Supabase no pudo enviar el correo. Falta configurar el correo propio (SMTP)." : `No se pudo invitar: ${error.message}` })
      }
      if (ya) return responder(409, { error: "Esa persona ya está en el equipo." })
      for (let page = 1; !userId; page++) {
        const { data, error: e } = await admin.auth.admin.listUsers({ page, perPage: 200 })
        if (e || !data.users.length) break
        userId = data.users.find((u) => u.email?.toLowerCase() === email)?.id
      }
      if (!userId) return responder(500, { error: "No se encontró la cuenta existente." })
      mensaje = "Esa persona ya tenía cuenta: quedó habilitada con su contraseña de siempre."
    }
    if (taller) {
      if (ya) return responder(409, { error: "Esa persona ya pertenece a un taller." })
      const { error: e } = await admin.rpc("alta_taller", { p_user: userId, p_email: email, p_nombre: nombre, p_taller: taller, p_slug: slug, p_version: Number(cuerpo.version) || 1, p_modulos: Array.isArray(cuerpo.modulos) ? cuerpo.modulos.filter((m: unknown) => typeof m === "string" && m !== "guardia") : [] })
      if (e) return responder(500, { error: /slug/.test(e.message) ? "Ese nombre de enlace ya está usado." : `No se pudo crear el taller: ${e.message}` })
      return responder(200, { mensaje: `Taller creado. ${mensaje}` })
    }
    if (ya) return responder(200, { mensaje: "Invitación reenviada." })
    const { error: errorAlta } = await admin.from("equipo").insert({
      dueno_id: (perfil as any).dueno_id, user_id: userId, email, nombre, rol, operario_id: cuerpo.operario_id || null,
    })
    if (errorAlta) return responder(500, { error: `No se pudo sumar al equipo: ${errorAlta.message}` })
    return responder(200, { mensaje })
  } catch (e) {
    console.error(e)
    return responder(500, { error: "Error inesperado al invitar." })
  }
})
