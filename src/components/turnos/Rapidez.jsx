import { cuentas } from "../../logic/express.js"
import { C } from "../../styles/theme.js"
import { fmtDia, fmtMoney } from "../../utils/formatters.js"
const VENTAJAS = ["Tu equipo pasa primero en la mesa del técnico", "Apartamos o salimos a comprar tu repuesto apenas se confirma", "Te avisamos por WhatsApp en cada paso"]
// Dos opciones claras. Los lugares que quedan son los reales de ese día
export function Rapidez({ f, op, precio, libres, inicio, poner }) {
  if (!op.express) return null
  const x = cuentas({ precio, express: true, op }), hay = libres > 0
  const caja = si => ({ display: "block", width: "100%", textAlign: "left", background: si ? C.surface2 : "none", border: `2px solid ${si ? "#ffb347" : C.border}`, borderRadius: 12, padding: 14, color: C.text, fontFamily: "inherit", fontSize: 15, cursor: "pointer", marginTop: 8 })
  return <section role="group" aria-label="Velocidad del servicio" style={{ marginTop: 18 }}><b>¿Qué tan rápido lo necesitás?</b>
    <button type="button" aria-pressed={!f.express} onClick={() => poner({ express: false })} style={{ ...caja(!f.express), borderColor: !f.express ? C.accent : C.border }}><b>Normal</b><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>Lo atendemos en tu horario, por orden de llegada</div></button>
    <button type="button" aria-pressed={f.express} disabled={!hay} onClick={() => poner({ express: true })} style={{ ...caja(f.express), opacity: hay ? 1 : .55, cursor: hay ? "pointer" : "default" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b style={{ color: "#ffb347" }}>⚡ Express</b><b>+{fmtMoney(x.extra)}</b></div>
      {hay ? <><ul style={{ listStyle: "none", padding: 0, margin: "8px 0 0", fontSize: 14, lineHeight: 1.5 }}>{VENTAJAS.map(v => <li key={v}><b style={{ color: "#ffb347" }}>✓</b> {v}</li>)}</ul><div style={{ marginTop: 8, fontSize: 13, fontWeight: 700, color: "#ffb347" }}>{libres === 1 ? "Queda 1 lugar express" : `Quedan ${libres} lugares express`} para el {fmtDia(inicio).toLowerCase()}</div></> : <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>Ya no quedan lugares express ese día. Probá con otro.</div>}
    </button></section>
}
