import { progreso, tipoGuia } from "../../logic/guiaTecnica.js"
import { cargaDe, duracion, textoCarga } from "../../logic/trabajo.js"
import { falta } from "../../logic/presencia.js"
import { useAhora } from "../../hooks/useTrabajo.js"
import { C, cardStyle } from "../../styles/theme.js"
import { Barra } from "./Avance.jsx"
// Quién está libre, quién está con qué y cuánto trabajo tiene cada uno
export function CargaEquipo({ ops, reps, turnos, trabajos, avances, tiempos }) {
  const ahora = useAhora(trabajos.some(t => !t.fin), 30000), l = ops.map(o => cargaDe(o, { reps, turnos, trabajos, tiempos }, ahora)).sort((a, b) => a.minutos - b.minutos)
  if (!l.length) return null
  return <section aria-label="Carga del equipo" style={{ ...cardStyle, marginBottom: 20 }}><b style={{ fontSize: 15 }}>👷 ¿Quién está libre?</b>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(230px,1fr))", gap: 12, marginTop: 10 }}>{l.map(c => <div key={c.op.id} style={{ borderLeft: `4px solid ${falta(c.op) ? C.border : c.libre ? "#35d07f" : c.trabajando ? C.accent : C.warn}`, paddingLeft: 10 }}><b>{c.op.nombre}</b>{c.urgentes > 0 && ` 🔥${c.urgentes}`}<div style={{ fontSize: 13, color: falta(c.op) ? C.warn : c.libre ? "#35d07f" : "var(--c-sub,#a3a9bf)" }}>{falta(c.op) ? `${c.op.motivo || "no está viniendo"}${c.libre ? "" : ` · tiene ${textoCarga(c)}`}` : textoCarga(c)}</div>
      {c.trabajando?.r && <div style={{ fontSize: 13, marginTop: 4 }}>Con {c.trabajando.r.modelo} · {duracion(c.trabajando.total)} de {duracion(c.trabajando.t.estimado)}<div style={{ marginTop: 4 }}><Barra pct={progreso(tipoGuia(c.trabajando.r), avances, c.trabajando.r.id).pct} color={c.trabajando.total > c.trabajando.t.estimado ? C.warn : C.accent} /></div></div>}</div>)}</div></section>
}
