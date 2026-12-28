// Enter pasa al campo siguiente dentro de un bloque con data-campos; en el último va al botón con data-principal.
// Ctrl+Enter va directo al botón. Los textos largos conservan Enter como renglón nuevo.
const CAMPOS = "input:not([type=file]):not([type=checkbox]):not([type=radio]):not([type=hidden]):not([readonly]):not(:disabled), select:not(:disabled), textarea:not(:disabled)"
export function alTeclear(e) {
  if (e.key !== "Enter" || e.defaultPrevented || e.isComposing || e.nativeEvent?.isComposing) return
  const caja = e.target.closest?.("[data-campos]"), directo = e.ctrlKey || e.metaKey
  if (!caja || !directo && !["INPUT", "SELECT"].includes(e.target.tagName)) return
  if (!directo && ["checkbox", "radio"].includes(e.target.type)) { e.preventDefault(); return e.target.click() }
  if (!directo && e.target.type === "file") return
  e.preventDefault()
  const visibles = [...caja.querySelectorAll(CAMPOS)].filter(x => x.offsetParent), sigue = visibles[visibles.indexOf(e.target) + 1]
  if (sigue && !directo) { sigue.focus(); return sigue.select?.() }
  const boton = caja.querySelector("[data-principal]")
  if (!boton || boton.disabled) return
  // Avanzar un paso no guarda nada: se hace enseguida. Guardar pide un segundo Enter, con el botón ya marcado
  boton.dataset.principal === "avanza" || directo ? boton.click() : boton.focus()
}
// Flechas entre botones de una misma grilla
export function flechasEntreBotones(e) {
  const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
  if (!paso || e.target.tagName !== "BUTTON") return
  const l = [...e.currentTarget.querySelectorAll("button:not(:disabled)")], i = l.indexOf(e.target)
  e.preventDefault(); l[(i + paso + l.length) % l.length]?.focus()
}
export const conMouse = () => !!globalThis.matchMedia?.("(hover: hover) and (pointer: fine)").matches

// Qué renglón queda marcado al buscar un cliente; el último (cantidad) es "Cliente nuevo".
// Con nombre y apellido escritos y sin nadie igual, es alguien nuevo: no se elige por error a otro parecido
const limpio = t => String(t || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ")
export function clienteMarcado(encontrados, busca) {
  const q = limpio(busca), exacto = encontrados.findIndex(c => limpio(c.nombre) === q)
  if (exacto >= 0) return exacto
  if (!encontrados.length || (q.includes(" ") && !/\d/.test(q))) return encontrados.length
  return 0
}
