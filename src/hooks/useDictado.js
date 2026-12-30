import { useEffect, useRef, useState } from "react"
import { corregirDictado, ERROR_MICROFONO, juntar, juntarFrases, SIN_DICTADO } from "../logic/dictado.js"
const Motor = () => window.SpeechRecognition || window.webkitSpeechRecognition
const LIMITE = 10 * 60000
let cortarOtro = null // un solo micrófono por vez
// Voz a texto del navegador. Sigue escuchando aunque haya silencios, hasta que la persona lo corta
export function useDictado(onTexto) {
  const [escuchando, setEscuchando] = useState(false), [error, setError] = useState("")
  const x = useRef({}), avisar = useRef(onTexto); avisar.current = onTexto
  const parar = () => new Promise(listo => {
    const m = x.current; if (!m.rec) return listo()
    m.activo = false; clearTimeout(m.vence); m.listo = listo
    try { m.rec.stop() } catch { /* ya estaba cortado */ }
    setTimeout(() => cerrar(m), 1500) // algunos teléfonos no avisan que terminaron
  })
  function cerrar(m) { if (!m.rec) return; m.rec.onresult = m.rec.onend = m.rec.onerror = null; try { m.rec.abort() } catch { /* nada */ } m.rec = null; if (cortarOtro === m.cortar) cortarOtro = null; setEscuchando(false); m.listo?.(); m.listo = null }
  function empezar(base = "") {
    const M = Motor(); setError(""); if (!M) return setError(SIN_DICTADO)
    cortarOtro?.()
    const m = x.current = { activo: true, fijo: base, tramo: "", vacios: 0, rec: new M() }, rec = m.rec
    m.cortar = cortarOtro = () => { m.activo = false; cerrar(m) }
    rec.lang = "es-AR"; rec.interimResults = true
    rec.continuous = !/Android/i.test(navigator.userAgent) // en Android repite palabras: se escucha de a frases
    rec.onresult = e => { m.vacios = 0; m.tramo = Array.from(e.results).reduce((t, r, i, l) => i && l[i - 1].isFinal ? juntarFrases(t, r[0].transcript) : juntar(t, r[0].transcript), ""); avisar.current(corregirDictado(juntarFrases(m.fijo, m.tramo))) }
    rec.onerror = e => { if (e.error === "no-speech" || e.error === "aborted") return; m.activo = false; setError(ERROR_MICROFONO[e.error] || "Se cortó el dictado. Probá de nuevo.") }
    rec.onend = () => {
      if (x.current !== m) return
      m.fijo = juntarFrases(m.fijo, m.tramo); m.tramo = ""
      if (!m.activo) return cerrar(m)
      if (++m.vacios > 40) { m.activo = false; return cerrar(m) } // mucho tiempo sin que nadie hable
      setTimeout(() => { if (m.activo && m.rec) try { rec.start() } catch { cerrar(m) } }, 200)
    }
    m.vence = setTimeout(parar, LIMITE)
    try { rec.start(); setEscuchando(true) } catch { cerrar(m); setError(SIN_DICTADO) }
  }
  useEffect(() => { const f = () => document.hidden && x.current.rec && parar(); document.addEventListener("visibilitychange", f); return () => { document.removeEventListener("visibilitychange", f); clearTimeout(x.current.vence); x.current.activo = false; cerrar(x.current) } }, [])
  return { escuchando, error, empezar, parar }
}
