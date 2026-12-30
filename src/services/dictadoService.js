import { supabase } from "../supabase.js"
import { comasComunes, mismasPalabras } from "../logic/dictado.js"
let apagado = false // sin la clave cargada no se vuelve a preguntar hasta recargar
// Devuelve el dictado con puntuación. Si algo falla o tarda, devuelve lo dictado: una novedad nunca se pierde por esto
export async function puntuar(dictado) {
  const base = comasComunes(dictado)
  if (apagado || base.length < 12) return base
  try {
    const { data, error } = await Promise.race([supabase.functions.invoke("puntuar", { body: { texto: dictado } }), new Promise(r => setTimeout(() => r({ error: {} }), 6000))])
    if (error) { if ((await error.context?.json?.().catch(() => null))?.error === "sin_clave") apagado = true; return base }
    return data?.texto && mismasPalabras(data.texto, dictado) ? data.texto : base
  } catch { return base }
}
