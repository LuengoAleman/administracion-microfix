import { useState } from "react"
import { guiaDe, hechosDe, progreso } from "../../logic/guiaTecnica.js"
import { duracion, enCurso, estimadoDe, minutosDe, reloj } from "../../logic/trabajo.js"
import { useAhora } from "../../hooks/useTrabajo.js"
import { C, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { horaDe } from "../../utils/formatters.js"
import { Asistente } from "./Asistente.jsx"
import { DictarNovedad } from "./Dictado.jsx"
import { Pausar } from "./Pausar.jsx"
const ICONO = { paso: "✓", bien: "👍", tiempo: "⏳", trabado: "🧩", nota: "📝" }
export const Barra = ({ pct, color = C.accent }) => <div style={{ height: 8, background: C.bg, borderRadius: 4, overflow: "hidden" }}><div style={{ width: `${Math.min(100, pct)}%`, height: "100%", background: color }} /></div>
// Cronómetro, pasos y ayuda del equipo abierto. Lo maneja el técnico asignado, o gerencia cuando interviene; el resto lo mira
export function Avance({ r, trabajos, avances, tiempos, mio, yo, trabajo }) {
  const curso = enCurso(trabajos, mio ? yo : r.operario_id), aca = curso?.reparacion_id === r.id, ahora = useAhora(trabajos.some(t => t.reparacion_id === r.id && !t.fin))
  const [ayuda, setAyuda] = useState(false), [nota, setNota] = useState("")
  const total = minutosDe(trabajos.filter(t => t.reparacion_id === r.id), ahora), estimado = aca ? curso.estimado : estimadoDe(r.tipo, tiempos), g = guiaDe(r.tipo), hechos = hechosDe(avances, r.id), p = progreso(r.tipo, avances, r.id)
  const lista = avances.filter(a => a.reparacion_id === r.id && a.tipo !== "paso").slice(0, 8), pasado = total > estimado, { ocupado, empezar, avance } = trabajo
  return <section aria-label="Avance de la reparación" style={{ border: `1px solid ${aca ? C.accent : C.border}`, borderRadius: 12, padding: 14, margin: "14px 0" }}>
    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
      <div role="timer" aria-label="Tiempo trabajado" style={{ fontSize: 30, fontWeight: 900, fontVariantNumeric: "tabular-nums", color: pasado ? C.warn : aca ? C.accent : C.text }}>{reloj(total)}</div>
      <div style={{ flex: 1, minWidth: 130, fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>Estimado: {duracion(estimado)}{pasado && <b style={{ color: C.warn }}> · te pasaste {duracion(total - estimado)}</b>}<div>{aca ? "En marcha" : total > 0 ? "En pausa" : "Todavía sin empezar"}</div></div>
      {mio && (aca ? <Pausar trabajo={trabajo} /> : <button style={{ ...primaryButtonStyle, padding: "12px 18px" }} disabled={ocupado} onClick={() => empezar(r, Math.max(estimado, Math.ceil(total) + 15))}>▶ {total > 0 ? "Seguir" : "Iniciar reparación"}</button>)}
    </div>
    {hechos.size === 0 && <p style={{ background: C.surface2, borderRadius: 8, padding: 10, margin: "12px 0 0" }}>💡 <b>Para empezar:</b> {g.empezar}</p>}
    <div style={{ margin: "14px 0 6px", display: "flex", justifyContent: "space-between", fontSize: 13 }}><b>Pasos</b><span style={{ color: "var(--c-sub,#a3a9bf)" }}>{p.hechos} de {p.total}</span></div><Barra pct={p.pct} />
    <div style={{ marginTop: 10 }}>{g.pasos.map(x => { const si = hechos.has(x); return <label key={x} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "7px 0", cursor: mio ? "pointer" : "default", color: si ? "var(--c-sub,#a3a9bf)" : C.text, fontWeight: x === p.sigue ? 700 : 400 }}><input type="checkbox" checked={si} disabled={!mio || ocupado} onChange={() => avance(r.id, "paso", x)} style={{ marginTop: 2 }} /><span style={{ textDecoration: si ? "line-through" : "none" }}>{x}</span></label> })}</div>
    {mio && <><div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}><input aria-label="Novedad" value={nota} maxLength={500} onChange={e => setNota(e.target.value)} onKeyDown={async e => { if (e.key === "Enter" && nota.trim()) { e.preventDefault(); if (await avance(r.id, "nota", nota.trim(), 0, "Novedad anotada")) setNota("") } }} placeholder="Anotar una novedad" style={{ ...inputStyle, flex: 1, minWidth: 180 }} /><button type="button" style={ghostButtonStyle} disabled={!nota.trim() || ocupado} onClick={async () => { if (await avance(r.id, "nota", nota.trim(), 0, "Novedad anotada")) setNota("") }}>Anotar</button><DictarNovedad ocupado={ocupado} guardar={(x, aviso) => avance(r.id, "nota", x, 0, aviso)} /><button type="button" aria-expanded={ayuda} style={{ ...ghostButtonStyle, color: C.warn, borderColor: C.warn }} onClick={() => setAyuda(!ayuda)}>🧩 Necesito ayuda</button></div>
      {ayuda && <Asistente r={r} onTrabado={t => avance(r.id, "trabado", t)} />}</>}
    {lista.length > 0 && <div style={{ marginTop: 12, fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>{lista.map(a => <div key={a.id}>{ICONO[a.tipo]} {horaDe(a.created_at)} · {a.texto || (a.tipo === "bien" ? "Va bien" : "Pidió más tiempo")}</div>)}</div>}
  </section>
}
