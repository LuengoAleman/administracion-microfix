import { useEffect, useRef } from "react"
import { C } from "../../styles/theme.js"
// Queda junto al botón hasta que se guarda o se corrige. Lo cargado no se pierde
export function NoSeGuardo({ motivo, titulo = "La orden NO se guardó" }) {
  const caja = useRef(null)
  useEffect(() => { if (motivo) caja.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }) }, [motivo])
  if (!motivo) return null
  return <div ref={caja} role="alert" style={{ border: `2px solid ${C.danger}`, background: "rgba(255,77,109,.14)", borderRadius: 10, padding: 14, marginTop: 14, fontSize: 15 }}><b>⚠️ {titulo}</b><div style={{ marginTop: 4 }}>{motivo}</div><div style={{ marginTop: 4, fontSize: 13, color: C.sub }}>Lo que cargaste sigue acá. Corregilo y volvé a tocar el botón.</div></div>
}
