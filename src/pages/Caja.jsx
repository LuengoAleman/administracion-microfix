import { BotonCerrar } from "../components/common/BotonCerrar.jsx"
import { useEffect, useState } from "react"
import { Empty } from "../components/common/Empty.jsx"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { MontoInput } from "../components/common/MontoInput.jsx"
import { CATS_GASTO } from "../config/catalogs.js"
import { puede } from "../logic/acceso.js"
import { conDeuda, MEDIOS, saldoDe, totalesCaja } from "../logic/cierre.js"
import { anularCaja, cerrarCaja, listarCaja, listarCierres, registrarCaja } from "../services/cajaService.js"
import { C, cardStyle, dangerButtonStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { textoError } from "../utils/errores.js"
import { fmtMoney } from "../utils/formatters.js"
const hora = d => new Date(d).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
const NUEVO = { tipo: "Ingreso", monto: 0, medio: "Efectivo", concepto: "", categoria: "" }

export function Caja({ reps, pagos, perfil, session, reload, toast }) {
  const [movs, setMovs] = useState([])
  const [cierres, setCierres] = useState([])
  const [f, setF] = useState(null)
  const [cierre, setCierre] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const todo = puede(perfil, "finanzas"), cobra = puede(perfil, "caja"), yo = session.user.id
  async function cargar() { const [m, c] = await Promise.all([listarCaja(), listarCierres()]); if (m.error || c.error) toast(textoError(m.error || c.error), "err"); setMovs(m.data || []); setCierres(c.data || []) }
  useEffect(() => { cargar() }, [])
  async function hacer(accion, aviso) { setOcupado(true); const r = await accion(); if (!r.error) await Promise.all([cargar(), reload()]); setOcupado(false); toast(r.error ? textoError(r.error) : aviso, r.error ? "err" : undefined); return !r.error }
  const abiertos = movs.filter(m => !m.cierre_id), mios = abiertos.filter(m => m.creado_por === yo), t = totalesCaja(mios)
  const personas = [...new Set(abiertos.filter(m => m.creado_por !== yo).map(m => m.creado_por))].map(id => { const l = abiertos.filter(m => m.creado_por === id); return { id, quien: l[0].quien, l, ...totalesCaja(l) } })
  const deudas = conDeuda(reps, pagos)
  const esperado = t.efectivo + (Number(cierre?.fondo) || 0), dif = cierre ? (Number(cierre.contado) || 0) - esperado : 0
  const Mov = ({ m }) => <div style={{ display: "flex", gap: 10, alignItems: "center", borderTop: `1px solid ${C.border}`, padding: "8px 0", opacity: m.anulado ? .5 : 1, fontSize: 13 }}><span style={{ color: "var(--c-sub,#a3a9bf)", width: 85, flexShrink: 0 }}>{hora(m.created_at)}</span><span style={{ flex: 1, textDecoration: m.anulado ? "line-through" : "none" }}>{m.concepto} <span style={{ color: "var(--c-sub,#a3a9bf)" }}>· {m.medio}{m.anulado && ` · anulado: ${m.anulado}`}</span></span><b style={{ color: m.tipo === "Ingreso" ? C.accent : "#ff8fa3" }}>{m.tipo === "Ingreso" ? "+" : "−"}{fmtMoney(m.monto)}</b>{!m.anulado && !m.cierre_id && <button aria-label="Anular" style={{ ...dangerButtonStyle, padding: "3px 8px" }} disabled={ocupado} onClick={() => { const x = prompt("¿Por qué lo anulás?")?.trim(); if (x) hacer(() => anularCaja(m.id, x), "Anulado") }}>✕</button>}</div>
  return <div style={{ maxWidth: 1000, margin: "0 auto" }}>
    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 16 }}><div style={{ flex: 1, fontSize: 20, fontWeight: 800 }}>💵 Caja</div>{cobra && <><button style={{ ...ghostButtonStyle, color: C.text }} onClick={() => setF({ ...NUEVO })}>+ Movimiento</button><button style={primaryButtonStyle} disabled={!mios.length} onClick={() => setCierre({ contado: "", fondo: 0, nota: "" })}>Cerrar mi caja</button></>}</div>
    {f && <div data-campos style={{ ...cardStyle, marginBottom: 16, borderColor: C.accent }}><BotonCerrar onClick={() => setF(null)} /><b>Movimiento de caja</b><div style={{ clear: "both" }} /><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12 }}>
      <FieldGroup label="Tipo"><select aria-label="Tipo" value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })} style={inputStyle}><option value="Ingreso">Entra plata</option><option value="Egreso">Sale plata</option></select></FieldGroup>
      <FieldGroup label="Monto ($)"><MontoInput aria-label="Monto" value={f.monto} onChange={v => setF({ ...f, monto: v })} /></FieldGroup>
      <FieldGroup label="Medio"><select value={f.medio} onChange={e => setF({ ...f, medio: e.target.value })} style={inputStyle}>{MEDIOS.map(m => <option key={m}>{m}</option>)}</select></FieldGroup>
      <FieldGroup label="Detalle"><input aria-label="Detalle" value={f.concepto} onChange={e => setF({ ...f, concepto: e.target.value })} style={inputStyle} placeholder="Venta de funda, cadete..." /></FieldGroup>
      {f.tipo === "Egreso" && <FieldGroup label="¿Es un gasto?"><select aria-label="Categoría" value={f.categoria} onChange={e => setF({ ...f, categoria: e.target.value })} style={inputStyle}><option value="">No, es un retiro</option>{CATS_GASTO.map(c => <option key={c}>{c}</option>)}</select></FieldGroup>}</div>
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 12 }}><button style={ghostButtonStyle} onClick={() => setF(null)}>Cancelar</button><button data-principal style={primaryButtonStyle} disabled={ocupado || !Number(f.monto) || !f.concepto.trim()} onClick={async () => { if (await hacer(() => registrarCaja({ ...f, categoria: f.tipo === "Egreso" ? f.categoria || null : null }), "Registrado")) setF(null) }}>Guardar</button></div></div>}
    {cierre && <div data-campos style={{ ...cardStyle, marginBottom: 16, borderColor: C.warn }}><BotonCerrar onClick={() => setCierre(null)} /><b>Cerrar mi caja</b><p style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>Contá solo los billetes. Lo demás se controla con el banco.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 12 }}><FieldGroup label="Cambio con el que arranqué ($)"><MontoInput aria-label="Cambio inicial" value={cierre.fondo} onChange={v => setCierre({ ...cierre, fondo: v })} /></FieldGroup><FieldGroup label="Efectivo contado ($)"><MontoInput aria-label="Efectivo contado" value={cierre.contado} onChange={v => setCierre({ ...cierre, contado: v })} /></FieldGroup><FieldGroup label="Nota"><input aria-label="Nota del cierre" value={cierre.nota} onChange={e => setCierre({ ...cierre, nota: e.target.value })} style={inputStyle} /></FieldGroup></div>
      <p>Tendría que haber <b>{fmtMoney(esperado)}</b>{cierre.contado !== "" && <b style={{ color: dif ? "#ff8fa3" : C.accent }}> · {dif ? `${dif > 0 ? "sobran" : "faltan"} ${fmtMoney(Math.abs(dif))}: explicalo en la nota` : "coincide ✅"}</b>}</p>
      <button data-principal style={primaryButtonStyle} disabled={ocupado || cierre.contado === ""} onClick={async () => { if (await hacer(() => cerrarCaja(cierre.contado, cierre.fondo, cierre.nota), "Caja cerrada")) setCierre(null) }}>Confirmar cierre</button> <button style={ghostButtonStyle} onClick={() => setCierre(null)}>Cancelar</button></div>}
    {cobra && <div style={{ ...cardStyle, marginBottom: 16 }}><b>Mi caja abierta</b><div style={{ display: "flex", gap: 18, flexWrap: "wrap", margin: "10px 0" }}>{Object.entries(t.porMedio).map(([m, v]) => <div key={m}><div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)" }}>{m}</div><b style={{ fontSize: 20 }}>{fmtMoney(v)}</b></div>)}</div>{mios.length ? mios.map(m => <Mov key={m.id} m={m} />) : <Empty icon="💵" text="Sin movimientos desde el último cierre" />}</div>}
    {todo && personas.map(p => <details key={p.id} style={{ ...cardStyle, marginBottom: 10 }}><summary style={{ cursor: "pointer" }}><b>Caja de {p.quien}</b> · efectivo {fmtMoney(p.efectivo)} · total {fmtMoney(p.total)}</summary>{p.l.map(m => <Mov key={m.id} m={m} />)}</details>)}
    {deudas.length > 0 && <div style={{ ...cardStyle, marginBottom: 16, borderColor: C.danger }}><b>⚠️ Entregados con saldo ({deudas.length})</b>{deudas.map(r => <div key={r.id} style={{ borderTop: `1px solid ${C.border}`, padding: "8px 0", fontSize: 13 }}>{r.nro_orden} · {r.cliente_nombre} · debe <b style={{ color: "#ff8fa3" }}>{fmtMoney(saldoDe(r, pagos))}</b></div>)}</div>}
    {cierres.length > 0 && <div style={cardStyle}><b>Cierres anteriores</b>{cierres.map(c => <div key={c.id} style={{ display: "flex", gap: 10, flexWrap: "wrap", borderTop: `1px solid ${C.border}`, padding: "8px 0", fontSize: 13 }}><span style={{ color: "var(--c-sub,#a3a9bf)" }}>{hora(c.created_at)}</span><span style={{ flex: 1, minWidth: 200 }}><b>{c.quien}</b> · {Object.entries(c.totales).map(([m, v]) => `${m} ${fmtMoney(v)}`).join(" · ")}{c.nota && ` · ${c.nota}`}</span><b style={{ color: Number(c.diferencia) ? "#ff8fa3" : C.accent }}>{Number(c.diferencia) ? `${c.diferencia > 0 ? "Sobraron" : "Faltaron"} ${fmtMoney(Math.abs(c.diferencia))}` : "Coincide"}</b></div>)}</div>}
  </div>
}
