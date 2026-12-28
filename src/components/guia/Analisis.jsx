import { useState } from "react"
import { nivelInicial, tareasDe } from "../../logic/guia.js"
import { C, cardStyle, ghostButtonStyle, primaryButtonStyle } from "../../styles/theme.js"

const RESPUESTAS = [[1, "Nunca lo hice"], [2, "Con ayuda"], [3, "Lo hago solo"]]
// Una pregunta por pantalla. No es un examen: define cuánta ayuda mostrar
export function Analisis({ perfil, onListo, onDespues }) {
  const tareas = tareasDe(perfil)
  const [i, setI] = useState(0)
  const [r, setR] = useState({})
  function elegir(v) { const n = { ...r, [tareas[i].id]: v }; setR(n); if (i + 1 < tareas.length) setI(i + 1); else onListo(nivelInicial(perfil, n)) }
  return <section style={{ ...cardStyle, maxWidth: 560, margin: "20px auto", padding: 26 }}>
    <div style={{ fontSize: 22, fontWeight: 800 }}>Hola{perfil.nombre ? `, ${perfil.nombre}` : ""} 👋</div>
    <p style={{ color: "var(--c-sub,#a3a9bf)", lineHeight: 1.6 }}>Contanos qué ya sabés hacer en la app o en un taller, así te mostramos la ayuda justa. No es un examen y lo podés cambiar cuando quieras.</p>
    <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>Pregunta {i + 1} de {tareas.length}</div>
    <div style={{ height: 6, background: C.surface2, borderRadius: 3, margin: "6px 0 20px" }}><div style={{ height: 6, borderRadius: 3, background: C.accent, width: `${(i + 1) / tareas.length * 100}%` }} /></div>
    <div style={{ fontSize: 18, fontWeight: 700, minHeight: 52 }}>{tareas[i].pregunta}</div>
    <div style={{ display: "grid", gap: 8 }}>{RESPUESTAS.map(([v, t]) => <button key={v} onClick={() => elegir(v)} style={{ ...ghostButtonStyle, color: C.text, padding: 15, fontSize: 16, ...(r[tareas[i].id] === v ? { borderColor: C.accent } : {}) }}>{t}</button>)}</div>
    <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16 }}>{i > 0 ? <button style={ghostButtonStyle} onClick={() => setI(i - 1)}>← Anterior</button> : <span />}<button style={ghostButtonStyle} onClick={onDespues}>Después</button></div>
  </section>
}
export const Botonera = ({ children, ...p }) => <button style={{ ...primaryButtonStyle, padding: "13px 20px", fontSize: 15 }} {...p}>{children}</button>
