import { useState } from "react"
import { guiaDe, tipoGuia } from "../../logic/guiaTecnica.js"
import { Microfono } from "./Dictado.jsx"
import { preguntarAsistente } from "../../services/trabajoService.js"
import { C, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
// Primero la guía escrita, que está siempre. Después, el asistente para lo que no está en la guía
export function Asistente({ r, onTrabado }) {
  const g = guiaDe(tipoGuia(r))
  const [traba, setTraba] = useState(null), [texto, setTexto] = useState(""), [charla, setCharla] = useState([]), [estado, setEstado] = useState(""), [sinClave, setSinClave] = useState(false)
  async function preguntar(e) {
    e.preventDefault(); const p = texto.trim(); if (p.length < 3) return
    setEstado("Pensando...")
    const { data, error } = await preguntarAsistente({ orden: r.id, pregunta: p, antes: charla.slice(-3) })
    if (error === "sin_clave") { setSinClave(true); return setEstado("") }
    if (error) return setEstado(error)
    setCharla(c => [...c, { p, r: data.texto }]); setTexto(""); setEstado("")
  }
  return <section aria-label="Ayuda para este equipo" style={{ background: C.surface2, borderRadius: 12, padding: 14, marginTop: 12 }}>
    <b>🧭 ¿Dónde te trabaste?</b>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "10px 0" }}>{g.trabas.map(([t], i) => <button key={t} type="button" aria-pressed={traba === i} onClick={() => { setTraba(traba === i ? null : i); if (traba !== i) onTrabado(t) }} style={{ ...ghostButtonStyle, padding: "8px 12px", color: traba === i ? C.accent : C.text, borderColor: traba === i ? C.accent : C.border }}>{t}</button>)}</div>
    {traba !== null && <ol style={{ margin: "0 0 12px", paddingLeft: 22, lineHeight: 1.7 }}>{g.trabas[traba][1].map(x => <li key={x}>{x}</li>)}</ol>}
    {charla.map((x, i) => <div key={i} style={{ marginBottom: 12 }}><div style={{ fontWeight: 700 }}>{x.p}</div><div style={{ whiteSpace: "pre-wrap", lineHeight: 1.6, borderLeft: `3px solid ${C.accent}`, paddingLeft: 10, marginTop: 4 }}>{x.r}</div></div>)}
    {sinClave ? <p style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", margin: 0 }}>El asistente con inteligencia artificial todavía no está conectado. Mientras tanto usá la guía de arriba o pedí ayuda.</p>
      : <form onSubmit={preguntar} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><input aria-label="Preguntarle al asistente" value={texto} maxLength={600} onChange={e => setTexto(e.target.value)} placeholder="Preguntale al asistente: consume 80 mA y no arranca..." style={{ ...inputStyle, flex: 1, minWidth: 200 }} /><button style={primaryButtonStyle} disabled={estado === "Pensando..."}>Preguntar</button><Microfono que="la pregunta" valor={texto} onTexto={t => setTexto(t.slice(0, 600))} /></form>}
    {estado && <div role="status" style={{ fontSize: 13, color: C.warn, marginTop: 8 }}>{estado}</div>}
    {charla.length > 0 && <div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)", marginTop: 8 }}>Puede equivocarse. Confirmá con el esquema o midiendo antes de tocar la placa.</div>}
  </section>
}
