import { useCallback, useEffect, useRef, useState } from "react"
import { callar, masImportante, NIVELES_AVISO, prepararSonido, sonar } from "../logic/sonidos.js"
import { leerAvisos, marcarLeidos, registrarSW, renovarPush } from "../services/avisosService.js"
const CLAVE = "taller-silencio"
const leer = () => { try { return localStorage.getItem(CLAVE) === "si" } catch { return false } }
export function useAvisos({ toast, ir, reload }) {
  const [avisos, setAvisos] = useState([])
  const [silencio, setSilencio] = useState(leer)
  const [push, setPush] = useState(false)
  const ultimo = useRef(null), mudo = useRef(silencio), irA = useRef(ir)
  mudo.current = silencio; irA.current = ir
  const cargar = useCallback(async () => {
    const { data } = await leerAvisos()
    if (!data) return
    setAvisos(data)
    // Lo que ya estaba al abrir no suena: solo lo que entra desde ese momento
    const nuevos = ultimo.current === null ? [] : data.filter(a => a.id > ultimo.current && !a.leido)
    ultimo.current = Math.max(ultimo.current || 0, data[0]?.id || 0)
    if (!nuevos.length) return
    const a = masImportante(nuevos)
    if (!mudo.current) sonar(a.nivel)
    toast(`${/^[🚨⚡]/u.test(a.titulo) ? "" : `${NIVELES_AVISO[a.nivel]?.icono || ""} `}${a.titulo}${nuevos.length > 1 ? ` y ${nuevos.length - 1} más` : ""}`, a.nivel === "urgente" ? "err" : a.nivel === "compra" ? "warn" : "ok")
    reload?.()
  }, [reload])
  useEffect(() => {
    cargar(); registrarSW(); renovarPush().then(setPush).catch(() => {})
    const t = setInterval(cargar, 20000), toque = () => prepararSonido()
    const mensaje = e => { if (e.data?.aviso) cargar(); if (e.data?.ir) irA.current(e.data.ir) }
    window.addEventListener("focus", cargar); window.addEventListener("pointerdown", toque); window.addEventListener("keydown", toque)
    navigator.serviceWorker?.addEventListener("message", mensaje)
    return () => { clearInterval(t); window.removeEventListener("focus", cargar); window.removeEventListener("pointerdown", toque); window.removeEventListener("keydown", toque); navigator.serviceWorker?.removeEventListener("message", mensaje); callar() }
  }, [cargar])
  async function leidos(ids) { callar(); if (!ids.length) return; setAvisos(l => l.map(a => ids.includes(a.id) ? { ...a, leido: a.leido || new Date().toISOString() } : a)); await marcarLeidos(ids) }
  function callarSiempre(si) { setSilencio(si); if (si) callar(); try { localStorage.setItem(CLAVE, si ? "si" : "") } catch { /* vale hasta cerrar */ } }
  return { avisos, leidos, silencio, callarSiempre, push, setPush }
}
