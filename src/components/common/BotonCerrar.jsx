import { useEffect, useRef } from "react"
import { ghostButtonStyle } from "../../styles/theme.js"
// Va primero dentro de una ventana: la cierra desde arriba y la trae a la vista al abrirse
export function BotonCerrar({ onClick }) {
  const ref = useRef(null)
  useEffect(() => { const p = ref.current.parentElement; p.style.scrollMarginTop = "64px"; const r = p.getBoundingClientRect(); if (r.top < 60 || r.top > window.innerHeight - 160) p.scrollIntoView({ block: "start" }) }, [])
  return <button ref={ref} type="button" onClick={onClick} aria-label="Cerrar" title="Cerrar" style={{ ...ghostButtonStyle, float: "right", padding: "8px 13px", fontSize: 15, marginLeft: 8, marginBottom: 8 }}>✕</button>
}
