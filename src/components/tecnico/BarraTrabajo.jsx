import { useEffect, useRef, useState } from "react"
import { progreso, tipoGuia } from "../../logic/guiaTecnica.js"
import { sonar } from "../../logic/sonidos.js"
import { duracion, enCurso, minutosDe, reloj, tocaPreguntar } from "../../logic/trabajo.js"
import { useAhora } from "../../hooks/useTrabajo.js"
import { C, ghostButtonStyle, primaryButtonStyle } from "../../styles/theme.js"
import { Asistente } from "./Asistente.jsx"
import { DictarNovedad } from "./Dictado.jsx"
import { Pausar } from "./Pausar.jsx"
// Acompaña al técnico en cualquier pantalla y, cada tanto, le pregunta cómo va
export function BarraTrabajo({ perfil, reps, trabajos, avances, trabajo, silencio, ir }) {
  const t = perfil.operario_id && enCurso(trabajos, perfil.operario_id), ahora = useAhora(!!t), r = t && reps.find(x => x.id === t.reparacion_id)
  const [ayuda, setAyuda] = useState(false), sono = useRef("")
  const total = t ? minutosDe(trabajos.filter(x => x.reparacion_id === t.reparacion_id), ahora) : 0, toca = tocaPreguntar(t, total, ahora), marca = toca && `${t.id}${t.ultima}${toca}`
  useEffect(() => { if (!marca || sono.current === marca) return; sono.current = marca; if (!silencio) sonar("tarea") }, [marca, silencio])
  useEffect(() => { setAyuda(false) }, [t?.id])
  if (!t || !r) return null
  const p = progreso(tipoGuia(r), avances, r.id), { ocupado, avance } = trabajo, boton = { ...ghostButtonStyle, color: C.text, padding: "9px 13px" }
  return <aside aria-label="Trabajo en curso" style={{ background: C.surface, border: `1px solid ${toca ? C.warn : C.accent}`, borderRadius: 12, padding: 12, marginBottom: 16 }}>
    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}><b style={{ fontVariantNumeric: "tabular-nums", fontSize: 18, color: total > t.estimado ? C.warn : C.accent }}>⏱ {reloj(total)}</b><button aria-label={`Abrir la orden ${r.nro_orden}`} onClick={() => ir("tareas", r.id)} style={{ background: "none", border: "none", color: C.text, font: "inherit", cursor: "pointer", padding: 0, flex: 1, minWidth: 150, textAlign: "left" }}><b>{r.marca} {r.modelo}</b> <span style={{ color: "var(--c-sub,#a3a9bf)" }}>· {r.nro_orden} · paso {Math.min(p.hechos + 1, p.total)} de {p.total}</span> <span style={{ color: C.accent, fontWeight: 700, whiteSpace: "nowrap" }}>Abrir ›</span></button><DictarNovedad key={`d${t.id}`} ocupado={ocupado} guardar={(x, aviso) => avance(r.id, "nota", x, 0, aviso)} /><Pausar key={t.id} trabajo={trabajo} style={{ padding: "9px 13px" }} /></div>
    {toca && <div role="alert" style={{ borderTop: `1px solid ${C.border}`, marginTop: 10, paddingTop: 10 }}><b>{toca === "mitad" ? "Vas por la mitad del tiempo. ¿Cómo viene?" : `Se cumplieron los ${duracion(t.estimado)} estimados. ¿Cómo viene?`}</b>{p.sigue && <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>Lo que sigue: {p.sigue}</div>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}><button style={primaryButtonStyle} disabled={ocupado} onClick={() => avance(r.id, "bien", "", toca === "vencido" ? 15 : 0)}>👍 Va bien</button>{[15, 30, 60].map(m => <button key={m} style={boton} disabled={ocupado} onClick={() => avance(r.id, "tiempo", `Necesita ${m} min más`, m)}>+{m} min</button>)}<button aria-expanded={ayuda} style={{ ...boton, color: C.warn, borderColor: C.warn }} onClick={() => setAyuda(!ayuda)}>🧩 Estoy trabado</button></div></div>}
    {ayuda && <Asistente r={r} onTrabado={x => avance(r.id, "trabado", x)} />}
  </aside>
}
