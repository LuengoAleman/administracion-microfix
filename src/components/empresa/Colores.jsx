import { useState } from "react"
import { colorValido, coloresDe, FONDOS, leerTema, PALETAS } from "../../logic/tema.js"
import { C, ghostButtonStyle, inputStyle } from "../../styles/theme.js"
const igual = (a, b) => a.principal === b.principal && a.fondo === b.fondo
// Combinaciones listas o el color exacto de la marca. La pantalla cambia al tocar
export function Colores({ tema, onCambio }) {
  const t = leerTema(tema), [codigo, setCodigo] = useState(null), c = coloresDe(t)
  const poner = n => { setCodigo(null); onCambio({ ...t, ...n }) }
  return <div>
    <div role="group" aria-label="Combinaciones" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(165px,1fr))", gap: 8 }}>{PALETAS.map(([nombre, p]) => <button key={nombre} type="button" aria-pressed={igual(p, t)} onClick={() => poner(p)} style={{ ...ghostButtonStyle, display: "flex", gap: 10, alignItems: "center", padding: 10, color: C.text, textAlign: "left", borderColor: igual(p, t) ? C.accent : C.border, borderWidth: igual(p, t) ? 2 : 1 }}><span aria-hidden style={{ width: 34, height: 34, borderRadius: 8, flexShrink: 0, border: "1px solid #777", background: `linear-gradient(135deg, ${p.principal} 50%, ${FONDOS[p.fondo].surface} 50%)` }} />{nombre}</button>)}</div>
    <div style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "end", marginTop: 16 }}>
      <label style={{ fontSize: 13 }}>Color de tu marca<span style={{ display: "flex", gap: 8, marginTop: 4 }}><input type="color" aria-label="Elegir color" value={t.principal} onChange={e => poner({ principal: e.target.value })} style={{ width: 48, height: 40, padding: 2, background: "none", border: `1px solid ${C.border}`, borderRadius: 7, cursor: "pointer" }} /><input aria-label="Código del color" value={codigo ?? t.principal} maxLength={7} onChange={e => { const v = e.target.value.trim().toLowerCase(), n = v && v[0] !== "#" ? `#${v}` : v; setCodigo(n); if (colorValido(n)) onCambio({ ...t, principal: n }) }} style={{ ...inputStyle, width: 100 }} /></span></label>
      <label style={{ fontSize: 13 }}><span style={{ display: "block" }}>Fondo</span><select aria-label="Fondo" value={t.fondo} onChange={e => poner({ fondo: e.target.value })} style={{ ...inputStyle, marginTop: 4, width: 160, height: 40 }}>{Object.entries(FONDOS).map(([k, f]) => <option key={k} value={k}>{f.nombre}</option>)}</select></label>
    </div>
    {codigo && !colorValido(codigo) && <p style={{ color: C.warn, fontSize: 13, margin: "8px 0 0" }}>El código lleva # y 6 letras o números, por ejemplo #ff7a00.</p>}
    {c.accent !== t.principal && <p style={{ color: C.sub, fontSize: 13, margin: "8px 0 0" }}>Ese color es muy oscuro para leerse sobre el fondo. En las letras del panel lo aclaramos un poco; en el PDF va el tuyo.</p>}
  </div>
}
