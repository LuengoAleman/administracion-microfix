import { C } from "../../styles/theme.js"
// Los puntos van en verde y como guion, para que no parezcan casilleros para marcar
export function Condiciones({ texto, style }) {
  return <div style={{ lineHeight: 1.6, marginTop: 6, ...style }}>{String(texto || "").split("\n").filter(l => l.trim()).map((l, i) => {
    const punto = /^\s*[•●○◦*-]\s+/.test(l)
    return punto ? <div key={i} style={{ display: "flex", gap: 8 }}><span aria-hidden="true" style={{ color: C.accent, fontWeight: 800 }}>›</span><span>{l.replace(/^\s*[•●○◦*-]\s+/, "")}</span></div> : <div key={i}>{l}</div>
  })}</div>
}
