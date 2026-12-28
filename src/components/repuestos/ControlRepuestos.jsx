import { useState } from "react"
import { demorado, sinCerrar } from "../../logic/cierre.js"
import { falta, nombreCon } from "../../logic/presencia.js"
import { diasDesde, enTrabajo } from "../../logic/areas.js"
import { cerrarRepuesto, entregarStock, recibirDevolucion } from "../../services/cajaService.js"
import { C, cardStyle, dangerButtonStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
const COLOR = { Usado: "#35d07f", Devuelto: "#7fb0ff", "Dañado": "#ff8fa3", Entregado: C.warn, "A devolver": C.warn }

export function ControlRepuestos({ entregas, reps, ops, stock, reload, toast }) {
  const [f, setF] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const quien = e => ops.find(o => o.id === e.operario_id)?.nombre || "sin asignar"
  const orden = e => reps.find(r => r.id === e.reparacion_id)?.nro_orden || "sin orden"
  async function hacer(accion, aviso) {
    setOcupado(true); const { error } = await accion(); if (!error) await reload(); setOcupado(false)
    toast(error ? textoError(error) : aviso, error ? "err" : undefined); return !error
  }
  const devolver = entregas.filter(e => e.estado === "A devolver"), abiertos = entregas.filter(e => e.estado === "Entregado"), tarde = sinCerrar(entregas).filter(e => demorado(e)).length
  const fila = { display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", borderTop: `1px solid ${C.border}`, padding: "8px 0" }
  return <section style={{ ...cardStyle, marginBottom: 16, borderColor: tarde ? C.danger : C.border }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}><b style={{ flex: 1 }}>🔁 Repuestos en manos de los técnicos ({devolver.length + abiertos.length}){tarde > 0 && <span style={{ color: "#ff8fa3" }}> · ⚠️ {tarde} sin aclarar hace 2 días o más</span>}</b><button style={{ ...ghostButtonStyle, color: C.text }} onClick={() => setF(f ? null : { stock: "", operario: "", rep: "" })}>Entregar otro repuesto</button></div>
    {f && <div style={{ ...fila, border: "none" }}>
      <select aria-label="Repuesto a entregar" value={f.stock} onChange={e => setF({ ...f, stock: e.target.value })} style={{ ...inputStyle, flex: 1, minWidth: 180 }}><option value="">¿Qué repuesto?</option>{stock.filter(s => s.cantidad > 0).map(s => <option key={s.id} value={s.id}>{s.nombre} ({s.cantidad})</option>)}</select>
      <select aria-label="Técnico que recibe" value={f.operario} onChange={e => setF({ ...f, operario: e.target.value })} style={{ ...inputStyle, width: 160 }}><option value="">¿A quién?</option>{ops.map(o => <option key={o.id} value={o.id} disabled={falta(o)}>{nombreCon(o)}</option>)}</select>
      <select aria-label="Orden del repuesto" value={f.rep} onChange={e => setF({ ...f, rep: e.target.value })} style={{ ...inputStyle, width: 190 }}><option value="">Sin orden</option>{reps.filter(enTrabajo).map(r => <option key={r.id} value={r.id}>{r.nro_orden} · {r.modelo}</option>)}</select>
      <button style={primaryButtonStyle} disabled={ocupado || !f.stock || !f.operario} onClick={async () => { if (await hacer(() => entregarStock(f.stock, f.operario, f.rep), "Entregado: queda a nombre del técnico")) setF(null) }}>Entregar</button><button style={ghostButtonStyle} aria-label="Cerrar entrega" onClick={() => setF(null)}>Cancelar</button></div>}
    {devolver.map(e => <div key={e.id} style={fila}><div style={{ flex: 1, minWidth: 220 }}>↩️ <b>{e.repuesto}</b> · lo devuelve {quien(e)}<div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)" }}>{orden(e)} · {e.motivo}</div></div>
      <button style={primaryButtonStyle} disabled={ocupado} onClick={() => confirm("¿Lo tenés en la mano y está sano?") && hacer(() => recibirDevolucion(e.id, true), "De vuelta en el stock")}>Recibido, sano</button>
      <button style={dangerButtonStyle} disabled={ocupado} onClick={() => { const n = prompt("¿Qué daño tiene?")?.trim(); if (n) hacer(() => recibirDevolucion(e.id, false, n), "Registrado como pérdida") }}>Está dañado</button></div>)}
    {abiertos.map(e => { const d = diasDesde(e.created_at); return <div key={e.id} style={fila}><div style={{ flex: 1, minWidth: 220 }}>{demorado(e) && "⚠️ "}<b>{e.repuesto}</b> · lo tiene {quien(e)}<div style={{ fontSize: 12, color: demorado(e) ? "#ff8fa3" : "var(--c-sub,#a3a9bf)" }}>{orden(e)} · {d ? `hace ${d} día${d > 1 ? "s" : ""}` : "hoy"} · falta aclarar si se usó</div></div>
      <button style={ghostButtonStyle} disabled={ocupado} onClick={() => confirm("¿Confirmás que se usó?") && hacer(() => cerrarRepuesto(e.id, true), "Uso confirmado")}>Se usó</button></div> })}
    <details style={{ marginTop: 10 }}><summary style={{ cursor: "pointer", fontSize: 13, color: C.accent }}>Historial de repuestos</summary><div style={{ maxHeight: 300, overflowY: "auto" }}>{entregas.map(e => <div key={e.id} style={{ ...fila, fontSize: 12 }}><span style={{ color: "var(--c-sub,#a3a9bf)" }}>{new Date(e.created_at).toLocaleDateString("es-AR")}</span><span style={{ flex: 1, minWidth: 180 }}>{e.origen === "Scrap" && "♻️ "}{e.repuesto}{e.origen === "Scrap" && ` (scrap de ${e.donante})`} · {quien(e)} · {orden(e)}{(e.motivo || e.nota) && ` · ${[e.motivo, e.nota].filter(Boolean).join(" · ")}`}</span><b style={{ color: COLOR[e.estado] }}>{e.estado}</b></div>)}</div></details>
  </section>
}
