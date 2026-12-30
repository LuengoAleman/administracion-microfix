import { useState } from "react"
import { ACCESO, faltaAcceso, TIPOS_CLAVE } from "../../logic/recepcion.js"
import { guardarAcceso, verAcceso } from "../../services/reparacionesService.js"
import { C, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
export const SIN_ACCESO = { modo: "", tipo: "PIN", clave: "", acepta: false }

// Los 9 puntos del patrón. Se tocan en el orden en que se dibuja
function Patron({ valor, onCambio }) {
  const p = n => [(n - 1) % 3 * 60 + 30, Math.floor((n - 1) / 3) * 60 + 30], l = valor.split("").map(Number)
  return <div><svg viewBox="0 0 180 180" width="180" height="180" role="group" aria-label={`Patrón: ${valor || "vacío"}`} style={{ background: C.bg, borderRadius: 10, border: `1px solid ${C.border}`, touchAction: "manipulation" }}>
    <polyline points={l.map(n => p(n).join(",")).join(" ")} fill="none" stroke={C.accent} strokeWidth="4" />
    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => { const [x, y] = p(n), i = l.indexOf(n); return <g key={n} data-punto={n} style={{ cursor: onCambio ? "pointer" : "default" }} onClick={() => onCambio && i < 0 && onCambio(valor + n)}><circle cx={x} cy={y} r="26" fill="transparent" /><circle cx={x} cy={y} r={i < 0 ? 7 : 13} fill={i < 0 ? C.muted : C.accent} />{i >= 0 && <text x={x} y={y + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill={C.bg}>{i + 1}</text>}</g> })}
  </svg>{onCambio && <div><button type="button" onClick={() => onCambio("")} style={{ ...ghostButtonStyle, marginTop: 6 }}>Borrar y dibujar de nuevo</button></div>}</div>
}
// Se le pregunta al cliente si deja acceso para las pruebas
export function PreguntarAcceso({ valor, onCambio }) {
  const a = valor, poner = c => onCambio({ ...a, acepta: false, ...c })
  const boton = si => ({ ...ghostButtonStyle, padding: "11px 14px", color: C.text, ...(si ? { border: `1px solid ${C.accent}`, background: C.surface2, fontWeight: 800 } : {}) })
  return <section aria-label="Acceso al equipo" style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 14, margin: "14px 0" }}>
    <b>Acceso al equipo</b><div style={{ margin: "4px 0 10px" }}>Preguntale: «¿Nos dejás la clave para probarlo antes de entregártelo?»</div>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{Object.entries(ACCESO).map(([k, [t]]) => <button key={k} type="button" aria-pressed={a.modo === k} onClick={() => poner({ modo: k, clave: "" })} style={boton(a.modo === k)}>{t}</button>)}</div>
    {a.modo === "deja" && <div style={{ marginTop: 12 }}><div role="group" aria-label="Tipo de clave" style={{ display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>{TIPOS_CLAVE.map(t => <button key={t} type="button" aria-pressed={a.tipo === t} onClick={() => poner({ tipo: t, clave: "" })} style={boton(a.tipo === t)}>{t}</button>)}</div>
      {a.tipo === "Patrón" ? <><div style={{ fontSize: 13, marginBottom: 6 }}>Tocá los puntos en el orden en que lo dibuja.</div><Patron valor={a.clave} onCambio={clave => poner({ clave })} /></> : <input aria-label="Clave del equipo" autoComplete="off" inputMode={a.tipo === "PIN" ? "numeric" : "text"} maxLength={60} value={a.clave} onChange={e => poner({ clave: e.target.value })} placeholder={a.tipo === "PIN" ? "Ej.: 1234" : "Respetá mayúsculas y minúsculas"} style={{ ...inputStyle, fontSize: 18, padding: 12, maxWidth: 300 }} />}
      <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", marginTop: 6 }}>🔒 La ve solo el técnico que tiene el equipo y administración. No sale en la orden impresa.</div></div>}
    {a.modo && <label style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 12, padding: 12, border: `1px solid ${a.acepta ? "#35d07f" : C.warn}`, borderRadius: 8, fontWeight: 700, lineHeight: 1.45, cursor: "pointer" }}><input type="checkbox" aria-label="El cliente acepta lo del acceso" checked={a.acepta} onChange={e => onCambio({ ...a, acepta: e.target.checked })} style={{ width: 20, height: 20, flex: "none" }} /><span>Se lo leí y acepta: {ACCESO[a.modo][1]}</span></label>}
  </section>
}
// En la orden: qué decidió el cliente, la clave a pedido, y cambiarlo si cambió de idea
export function AccesoOrden({ r, puedeVer, puedeCargar, toast, onGuardado }) {
  const [clave, setClave] = useState(null)
  const [nuevo, setNuevo] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const modo = r.recepcion?.acceso?.modo
  if (r.estado === "Entregado" || (!modo && !puedeCargar)) return null
  async function ver() { setOcupado(true); const { data, error } = await verAcceso(r.id); setOcupado(false); if (error) return toast(textoError(error), "err"); setClave(data); setTimeout(() => setClave(null), 60000) }
  async function guardar() { const f = faltaAcceso(nuevo); if (f) return toast(f, "err"); setOcupado(true); const { data, error } = await guardarAcceso(r.id, nuevo); setOcupado(false); if (error) return toast(textoError(error), "err"); setNuevo(null); setClave(null); toast("Acceso guardado"); onGuardado?.(data) }
  return <div role="group" aria-label="Acceso de la orden" style={{ background: C.surface2, borderRadius: 8, padding: 10, fontSize: 14, margin: "10px 0", lineHeight: 1.5 }}>
    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}><span style={{ flex: 1, minWidth: 180, color: modo === "niega" ? C.warn : C.text }}>{modo === "deja" ? "🔓 El cliente dejó la clave" : modo === "sin_clave" ? "🔓 El equipo no tiene clave" : modo === "niega" ? "🔒 No dejó acceso: probá solo lo que se pueda sin desbloquear y anotá lo que no probaste." : "No se le preguntó si deja acceso"}</span>
      {modo === "deja" && puedeVer && !clave && <button type="button" disabled={ocupado} onClick={ver} style={{ ...ghostButtonStyle, color: C.text }}>Ver clave</button>}
      {puedeCargar && !nuevo && <button type="button" onClick={() => setNuevo(SIN_ACCESO)} style={ghostButtonStyle}>{modo ? "Cambiar" : "Cargar"}</button>}</div>
    {clave && <div style={{ marginTop: 8 }}>{clave.tipo === "Patrón" ? <Patron valor={clave.clave} /> : <>{clave.tipo}: <b style={{ fontSize: 20, letterSpacing: 1, userSelect: "all" }}>{clave.clave}</b></>}<div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)" }}>Se oculta en un minuto. Queda anotado que la viste.</div></div>}
    {nuevo && <><PreguntarAcceso valor={nuevo} onCambio={setNuevo} /><button type="button" disabled={ocupado} onClick={guardar} style={primaryButtonStyle}>Guardar acceso</button> <button type="button" onClick={() => setNuevo(null)} style={ghostButtonStyle}>Cancelar</button></>}
  </div>
}
