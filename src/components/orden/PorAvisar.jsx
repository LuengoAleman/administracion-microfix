import { useState } from "react"
import { estadoTexto } from "../../config/catalogs.js"
import { porAvisar } from "../../logic/versiones.js"
import { C, cardStyle, ghostButtonStyle } from "../../styles/theme.js"
// Lo que cambió en el taller y el cliente todavía no sabe
export function PorAvisar({ reps, avisarCliente, marcarAvisado }) {
  const lista = porAvisar(reps), [abierto, setAbierto] = useState(false)
  if (!lista.length) return null
  return <section style={{ ...cardStyle, padding: 12, marginBottom: 16, borderColor: "#25d366" }}>
    <button aria-expanded={abierto} onClick={() => setAbierto(!abierto)} style={{ background: "none", border: "none", color: C.text, font: "inherit", fontWeight: 800, cursor: "pointer", padding: 0, width: "100%", textAlign: "left" }}>📲 {lista.length === 1 ? "1 cliente espera novedades" : `${lista.length} clientes esperan novedades`} {abierto ? "▴" : "▾"}</button>
    {abierto && lista.map(r => <div key={r.id} style={{ borderTop: `1px solid ${C.border}`, marginTop: 10, paddingTop: 10, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><div style={{ flex: 1, minWidth: 190 }}><b>{r.cliente_nombre}</b> · {r.modelo}<div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>{r.nro_orden} · {estadoTexto(r.estado)}</div></div>
      {r.cliente_tel ? <button style={{ ...ghostButtonStyle, color: "#25d366", borderColor: "#25d366" }} onClick={() => avisarCliente(r)}>📲 Avisar</button> : <span style={{ color: C.warn, fontSize: 13 }}>Sin celular</span>}<button style={ghostButtonStyle} onClick={() => marcarAvisado(r)}>Ya le avisé</button></div>)}</section>
}
