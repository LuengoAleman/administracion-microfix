import { useState } from "react"
import { C, ghostButtonStyle, inputStyle } from "../../styles/theme.js"
const COSAS = ["Funda", "Chip", "Bandeja SIM", "Memoria", "Cargador", "Caja"]
const lista = t => String(t || "").split(", ").filter(Boolean)
function Elegir({ nombre, valor, onCambio, color }) {
  const l = lista(valor), propio = l.filter(x => !COSAS.includes(x)).join(", ")
  const [otro, setOtro] = useState(propio || null)
  const armar = (sel, o) => onCambio([...sel, o?.trim()].filter(Boolean).join(", ")), sel = l.filter(x => COSAS.includes(x))
  const boton = si => ({ ...ghostButtonStyle, padding: "10px 13px", color: C.text, ...(si ? { border: `1px solid ${color}`, background: C.surface2, fontWeight: 800, boxShadow: `inset 3px 0 ${color}` } : {}) })
  return <div role="group" aria-label={nombre}><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
    {COSAS.map(x => { const si = sel.includes(x); return <button key={x} type="button" aria-pressed={si} onClick={() => armar(si ? sel.filter(y => y !== x) : [...sel, x], otro)} style={boton(si)}>{si && "✓ "}{x}</button> })}
    <button type="button" aria-pressed={otro !== null} onClick={() => { setOtro(otro === null ? "" : null); if (otro !== null) armar(sel, "") }} style={boton(otro !== null)}>Otro</button></div>
    {otro !== null && <input aria-label={`${nombre}: otra cosa`} autoFocus={!otro} value={otro} maxLength={120} onChange={e => { const v = e.target.value.replace(/, /g, " y "); setOtro(v); armar(sel, v) }} placeholder="Escribí qué: auriculares, vidrio templado..." style={{ ...inputStyle, fontSize: 16, padding: 12, marginTop: 8 }} />}
  </div>
}
// El taller se queda solo con el equipo. Lo que se devuelve y lo que queda se anota aparte, y se confirma delante del cliente
export function SeEntrego({ entregado, queda, confirmado, onCambio }) {
  const [quedan, setQuedan] = useState(!!queda)
  const sacar = (de, otros) => lista(de).filter(x => !lista(otros).includes(x)).join(", ")
  return <div style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 14 }}>
    <div style={{ fontWeight: 800 }}>Se entregó al cliente</div>
    <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", margin: "2px 0 10px" }}>Marcá lo que sacaste del equipo y le devolviste en la mano.</div>
    <Elegir key={`e${quedan}`} nombre="Se entregó" valor={entregado} color="#35d07f" onCambio={v => onCambio({ entregado: v, queda: sacar(queda, v), confirmado: false })} />
    {quedan ? <div style={{ marginTop: 14 }}><div style={{ fontWeight: 800, marginBottom: 8 }}>Queda en el local</div><Elegir nombre="Queda en el local" valor={queda} color={C.warn} onCambio={v => onCambio({ queda: v, entregado: sacar(entregado, v), confirmado: false })} />
      <button type="button" style={{ ...ghostButtonStyle, marginTop: 8, padding: "6px 10px" }} onClick={() => { setQuedan(false); onCambio({ entregado, queda: "", confirmado: false }) }}>No queda nada más</button></div>
      : <button type="button" onClick={() => setQuedan(true)} style={{ ...ghostButtonStyle, marginTop: 10, padding: "8px 12px" }}>También queda algo en el local</button>}
    <label style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 14, padding: 12, border: `1px solid ${confirmado ? "#35d07f" : C.warn}`, borderRadius: 8, fontWeight: 700, cursor: "pointer" }}>
      <input type="checkbox" aria-label="Confirmo lo entregado" checked={!!confirmado} onChange={e => onCambio({ entregado, queda, confirmado: e.target.checked })} style={{ width: 20, height: 20, flex: "none" }} />
      <span>Confirmado con el cliente: {entregado ? `se lleva ${entregado.toLowerCase()}` : "no había nada para devolver"}. Acá {queda ? `queda el equipo y ${queda.toLowerCase()}` : "queda solo el equipo"}.</span></label>
  </div>
}
