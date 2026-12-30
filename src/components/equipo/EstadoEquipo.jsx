import { useEffect, useState } from "react"
import { alternarDano, GRUPOS_DANO, SIN_DANOS, leerEstado, textoEstado } from "../../logic/marcas.js"
import { C, ghostButtonStyle, inputStyle } from "../../styles/theme.js"
// Cómo llega el equipo: se marcan todas las que correspondan, haya foto o no
export function EstadoEquipo({ valor, onCambio, titulo = "¿Cómo llega el equipo?" }) {
  const [e, setE] = useState(() => leerEstado(valor))
  // La prueba guiada también anota detalles: si cambió por afuera, se actualiza sin perder el «Otro» que se está escribiendo
  useEffect(() => { if ((valor || "") !== textoEstado(e)) setE(leerEstado(valor)) }, [valor])
  const cambiar = n => { setE(n); onCambio(textoEstado(n)) }
  const boton = (si, color = C.accent) => ({ ...ghostButtonStyle, padding: "10px 13px", color: C.text, ...(si ? { border: `1px solid ${color}`, background: C.surface2, fontWeight: 800, boxShadow: `inset 3px 0 ${color}` } : {}) })
  const Boton = (x, color) => { const si = e.sel.includes(x); return <button key={x} type="button" aria-pressed={si} onClick={() => cambiar({ ...e, sel: alternarDano(e.sel, x) })} style={boton(si, color)}>{si && "✓ "}{x}</button> }
  return <div role="group" aria-label="Cómo llega el equipo"><div style={{ fontWeight: 800, marginBottom: 2 }}>{titulo}</div><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>Marcá todo lo que veas, podés elegir varias.</div>
    {GRUPOS_DANO.map(g => <div key={g.nombre} style={{ marginTop: 10 }}><div style={{ fontSize: 13, fontWeight: 700, marginBottom: 5, display: "flex", alignItems: "center", gap: 7 }}><span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: 9, background: g.color }} />{g.nombre}</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{g.lista.map(x => Boton(x, g.color))}</div></div>)}
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>{Boton(SIN_DANOS)}
      <button type="button" aria-pressed={e.otro !== null} onClick={() => cambiar({ ...e, otro: e.otro === null ? "" : null })} style={boton(e.otro !== null)}>Otro</button></div>
    {e.otro !== null && <input aria-label="Otro detalle del equipo" autoFocus value={e.otro} maxLength={150} onChange={x => cambiar({ ...e, otro: x.target.value })} placeholder="Escribí el detalle: botón hundido, bandeja rota..." style={{ ...inputStyle, fontSize: 16, padding: 12, marginTop: 8 }} />}
  </div>
}
