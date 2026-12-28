import { coloresDe, variablesDe } from "../logic/tema.js"
let puestas = [], elPanel = false
// Con la sesión abierta manda el taller de la persona, no el de la página pública
export const temaDelPanel = () => elPanel
export function aplicarTema(tema, donde) {
  if (donde === "panel") elPanel = true
  const v = variablesDe(tema), raiz = document.documentElement
  puestas.forEach(k => raiz.style.removeProperty(k)); puestas = Object.keys(v)
  for (const [k, c] of Object.entries(v)) raiz.style.setProperty(k, c)
  document.body.style.background = coloresDe(tema).bg
  document.querySelector("meta[name=theme-color]")?.setAttribute("content", coloresDe(tema).principal)
  // Se recuerda en este equipo para que la próxima vez no parpadee con otros colores
  if (donde) try { localStorage.setItem(`tema-${donde}`, JSON.stringify(tema || null)) } catch { /* sin almacenamiento */ }
}
export const temaGuardado = donde => { try { return JSON.parse(localStorage.getItem(`tema-${donde}`)) } catch { return null } }
