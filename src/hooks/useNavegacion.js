import { useEffect, useRef, useState } from "react"
// Pestañas con "Volver": usa el historial del navegador, así también sirve el botón atrás del celular
export function useNavegacion(inicio, alCambiar) {
  const [lugar, setLugar] = useState({ tab: inicio, n: 0 })
  const actual = useRef(lugar), aviso = useRef("")
  const puedeSalir = () => { if (aviso.current && !confirm(aviso.current)) return false; aviso.current = ""; return true }
  const poner = l => { actual.current = l; setLugar(l); alCambiar?.(); window.scrollTo(0, 0) }
  function abrir(tab) {
    if (!puedeSalir()) return false
    const l = { tab, n: actual.current.n + (tab === actual.current.tab ? 0 : 1) }
    window.history[tab === actual.current.tab ? "replaceState" : "pushState"](l, ""); poner(l)
    return true
  }
  useEffect(() => {
    window.history.replaceState(actual.current, "")
    const atras = e => {
      if (!e.state?.tab) return
      if (!puedeSalir()) return window.history.pushState(actual.current, "")
      poner(e.state)
    }
    window.addEventListener("popstate", atras)
    return () => window.removeEventListener("popstate", atras)
  }, [])
  return { tab: lugar.tab, abrir, volver: lugar.n > 0 ? () => window.history.back() : null, avisarAlSalir: t => { aviso.current = t }, pendiente: () => !!aviso.current }
}
