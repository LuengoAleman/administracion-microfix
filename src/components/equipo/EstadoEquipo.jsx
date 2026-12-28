import { useState } from "react"
import { DANOS, SIN_DANOS, leerEstado, textoEstado } from "../../logic/marcas.js"
import { C, ghostButtonStyle, inputStyle } from "../../styles/theme.js"
// Cómo llega el equipo: se marcan todas las que correspondan, haya foto o no
export function EstadoEquipo({ valor, onCambio }) {
  const [e, setE] = useState(() => leerEstado(valor))
  const cambiar = n => { setE(n); onCambio(textoEstado(n)) }
  const alternar = x => cambiar(x === SIN_DANOS ? { sel: e.sel.includes(x) ? [] : [x], otro: null } : { ...e, sel: e.sel.includes(x) ? e.sel.filter(y => y !== x) : [...e.sel.filter(y => y !== SIN_DANOS), x] })
  const boton = si => ({ ...ghostButtonStyle, padding: "10px 13px", color: C.text, ...(si ? { borderColor: C.accent, background: C.surface2, color: C.accent, fontWeight: 800 } : {}) })
  return <div role="group" aria-label="Cómo llega el equipo"><div style={{ fontWeight: 800, marginBottom: 2 }}>¿Cómo llega el equipo?</div><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", marginBottom: 8 }}>Marcá todo lo que veas, podés elegir varias.</div>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{[...DANOS, SIN_DANOS].map(x => { const si = e.sel.includes(x); return <button key={x} type="button" aria-pressed={si} onClick={() => alternar(x)} style={boton(si)}>{si && "✓ "}{x}</button> })}
      <button type="button" aria-pressed={e.otro !== null} onClick={() => cambiar({ sel: e.sel.filter(y => y !== SIN_DANOS), otro: e.otro === null ? "" : null })} style={boton(e.otro !== null)}>Otro</button></div>
    {e.otro !== null && <input aria-label="Otro detalle del equipo" autoFocus value={e.otro} maxLength={200} onChange={x => cambiar({ ...e, otro: x.target.value })} placeholder="Escribí el detalle: botón hundido, vidrio de cámara roto..." style={{ ...inputStyle, fontSize: 16, padding: 12, marginTop: 8 }} />}
  </div>
}
