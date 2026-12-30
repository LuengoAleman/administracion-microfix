import { useState } from "react"
import { novedadOk } from "../../logic/trabajo.js"
import { Microfono } from "./Dictado.jsx"
import { C, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
// Para pausar hay que contar cómo quedó. La base pide lo mismo (novedades_al_trabajar.sql)
export function Pausar({ trabajo, style }) {
  const [abierto, setAbierto] = useState(false), [hice, setHice] = useState(""), [falta, setFalta] = useState("")
  const { ocupado, pausar } = trabajo
  async function guardar(e) { e.preventDefault(); if (novedadOk(hice)) await pausar(hice.trim(), falta.trim()) }
  if (!abierto) return <button type="button" style={{ ...ghostButtonStyle, color: C.text, padding: "11px 16px", ...style }} disabled={ocupado} onClick={() => setAbierto(true)}>⏸ Pausar</button>
  return <form onSubmit={guardar} aria-label="Novedades antes de pausar" style={{ flexBasis: "100%", background: C.surface2, borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
    <label><b>¿Qué encontraste o qué hiciste?</b><textarea autoFocus value={hice} maxLength={350} onChange={e => setHice(e.target.value)} placeholder="Corto en la línea de carga, cambié el conector" style={{ ...inputStyle, minHeight: 64, fontSize: 16, marginTop: 6 }} /></label><Microfono que="la novedad" valor={hice} onTexto={t => setHice(t.slice(0, 350))} />
    <label>¿Qué falta? (si falta algo)<input value={falta} maxLength={120} onChange={e => setFalta(e.target.value)} placeholder="Probar carga y cerrar" style={{ ...inputStyle, fontSize: 16, marginTop: 6 }} /></label>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button style={{ ...primaryButtonStyle, opacity: novedadOk(hice) ? 1 : .5 }} disabled={ocupado || !novedadOk(hice)}>Guardar y pausar</button><button type="button" style={ghostButtonStyle} onClick={() => setAbierto(false)}>Seguir trabajando</button></div>
  </form>
}
