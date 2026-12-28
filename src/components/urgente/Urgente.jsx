import { useEffect, useState } from "react"
import { costoExpress } from "../../logic/express.js"
import { MOTIVOS, restante, urgentesAbiertas } from "../../logic/urgencia.js"
import { leerAgenda } from "../../services/turnosService.js"
import { C, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { fmtMoney, fmtTurno } from "../../utils/formatters.js"
import { FieldGroup } from "../common/FieldGroup.jsx"
export const ROJO = "var(--c-accent2,#ff5a36)"
export const Urgente = ({ x }) => <span style={{ display: "inline-block", background: ROJO, color: "#1d0a02", borderRadius: 20, padding: "2px 10px", fontSize: 12, fontWeight: 800 }}>🔥 Urgente{x.urgente_hasta && ` · ${restante(x.urgente_hasta)}`}</span>
const enHoras = h => new Date(Date.now() + h * 3600000)
const aCampo = f => { const d = new Date(f); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) }
const finDelDia = (mas = 0) => { const d = new Date(Date.now() + mas * 86400000); d.setHours(18, 0, 0, 0); return d }

// Una sola marca, con motivo y hora límite. Si ya hay 3, primero se ven cuáles son
export function MarcarUrgente({ orden, reps, conRecargo, onGuardar, onCerrar }) {
  const abiertas = urgentesAbiertas(reps).filter(r => r.id !== orden.id)
  const [motivo, setMotivo] = useState(orden.urgente_motivo || ""), [hasta, setHasta] = useState(aCampo(orden.urgente_hasta || (new Date().getHours() < 14 ? finDelDia() : finDelDia(1))))
  const [cobra, setCobra] = useState(!orden.urgente && !!conRecargo), [ag, setAg] = useState(null)
  useEffect(() => { if (conRecargo) leerAgenda().then(({ data }) => setAg(data)) }, [conRecargo])
  const base = Number(orden.precio_mo || 0) + Number(orden.costo_pieza || 0) || Number(orden.precio_total || 0) - Number(orden.recargo || 0)
  const extra = ag ? costoExpress(base, { pct: Number(ag.express_pct), minimo: Number(ag.express_minimo) }) : 0
  const chip = (si, t, fn) => <button key={t} type="button" aria-pressed={si} onClick={fn} style={{ ...ghostButtonStyle, padding: "8px 12px", color: si ? ROJO : C.text, borderColor: si ? ROJO : C.border }}>{si && "✓ "}{t}</button>
  return <div role="group" aria-label="Marcar urgente" data-campos style={{ border: `1px solid ${ROJO}`, borderRadius: 12, padding: 14, margin: "12px 0" }}>
    <b style={{ fontSize: 16 }}>🔥 ¿Por qué es urgente?</b>
    {abiertas.length >= 3 && <div role="alert" style={{ background: "rgba(255,90,54,.12)", borderRadius: 8, padding: 10, margin: "8px 0", fontSize: 14 }}><b>Ya hay {abiertas.length} urgentes.</b> Si todo es urgente, nada lo es. Hoy van primero:{abiertas.slice(0, 5).map(r => <div key={r.id}>• {r.nro_orden} · {r.modelo} · {r.urgente_motivo}{r.urgente_hasta && `, ${restante(r.urgente_hasta)}`}</div>)}</div>}
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "10px 0" }}>{MOTIVOS.map(m => chip(motivo === m, m, () => setMotivo(m)))}</div>
    <FieldGroup label="Otro motivo"><input aria-label="Motivo de urgencia" maxLength={120} value={MOTIVOS.includes(motivo) ? "" : motivo} onChange={e => setMotivo(e.target.value)} style={inputStyle} /></FieldGroup>
    <div style={{ display: "flex", gap: 8, alignItems: "end", flexWrap: "wrap", margin: "10px 0" }}><FieldGroup label="¿Para cuándo?"><input aria-label="Hora límite" type="datetime-local" value={hasta} onChange={e => setHasta(e.target.value)} style={{ ...inputStyle, width: 200 }} /></FieldGroup>{[["En 3 horas", enHoras(3)], ["Hoy a las 18", finDelDia()], ["Mañana a las 18", finDelDia(1)]].map(([t, d]) => chip(false, t, () => setHasta(aCampo(d))))}</div>
    {conRecargo && extra > 0 && <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "10px 0", cursor: "pointer" }}><input type="checkbox" checked={cobra} onChange={e => setCobra(e.target.checked)} /> Sumar el recargo por urgencia: <b>{fmtMoney(extra)}</b></label>}
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button type="button" data-principal disabled={!motivo.trim()} style={{ ...primaryButtonStyle, background: ROJO, opacity: motivo.trim() ? 1 : .5 }} onClick={() => onGuardar({ urgente: true, urgente_motivo: motivo.trim(), urgente_hasta: hasta ? new Date(hasta).toISOString() : null, ...(conRecargo ? { recargo: cobra ? extra : 0 } : {}) })}>Marcar urgente</button>{orden.urgente && <button type="button" style={ghostButtonStyle} onClick={() => onGuardar({ urgente: false, ...(conRecargo ? { recargo: 0 } : {}) })}>Quitar la urgencia</button>}<button type="button" style={ghostButtonStyle} onClick={onCerrar}>Cancelar</button></div>
  </div>
}
export const DatoUrgente = ({ x }) => <div style={{ fontSize: 13, color: "#ff9a80" }}>{[x.urgente_motivo, x.urgente_hasta && `para el ${fmtTurno(x.urgente_hasta).toLowerCase()}`, x.urgente_por && `lo marcó ${x.urgente_por}`, Number(x.recargo) > 0 && `recargo ${fmtMoney(x.recargo)}`].filter(Boolean).join(" · ")}</div>
