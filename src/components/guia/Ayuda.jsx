import { useState } from "react"
import { nivelDe, tareasDe } from "../../logic/guia.js"
import { C, ghostButtonStyle } from "../../styles/theme.js"

export function Pasos({ t }) {
  return <><p style={{ margin: "0 0 10px", color: "#a3a9bf" }}>{t.porque}</p>
    <ol style={{ margin: 0, paddingLeft: 22, lineHeight: 1.75 }}>{t.pasos.map(p => <li key={p}>{p}</li>)}</ol>
    <p style={{ margin: "10px 0 0", color: C.warn }}>⚠️ <b>Error común:</b> {t.error}</p></>
}
// Ayuda de la pantalla abierta. Inicial: a la vista. En marcha: a un toque. Avanzado: nada
export function Ayuda({ tab, perfil, guia }) {
  const tareas = tareasDe(perfil).filter(t => t.tab === tab && nivelDe(guia, t.lado) < 3)
  const [cual, setCual] = useState(null)
  if (!tareas.length) return null
  // Se muestra abierta la que menos practicó
  const menos = [...tareas].filter(t => nivelDe(guia, t.lado) === 1).sort((a, b) => (guia?.hechos?.[a.id] || 0) - (guia?.hechos?.[b.id] || 0))[0]?.id
  const abierta = cual ?? menos ?? ""
  const t = tareas.find(x => x.id === abierta)
  return <aside aria-label="Ayuda de esta pantalla" style={{ background: C.surface, border: `1px solid ${t ? C.accent : C.border}`, borderRadius: 12, padding: t ? 16 : 10, marginBottom: 18 }}>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: t ? 12 : 0 }}><span style={{ fontSize: 13, color: "#a3a9bf" }}>💡 Cómo se hace:</span>
      {tareas.map(x => <button key={x.id} aria-expanded={x.id === abierta} onClick={() => setCual(x.id === abierta ? "" : x.id)} style={{ ...ghostButtonStyle, padding: "6px 12px", color: x.id === abierta ? C.accent : C.text, borderColor: x.id === abierta ? C.accent : C.border }}>{x.titulo}</button>)}</div>
    {t && <Pasos t={t} />}
  </aside>
}
