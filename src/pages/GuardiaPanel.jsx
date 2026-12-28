import { useState } from "react"
import { Empty } from "../components/common/Empty.jsx"
import { DeGuardia } from "../components/turnos/DeGuardia.jsx"
import { TarjetaTurno } from "../components/turnos/TarjetaTurno.jsx"
import { enlace } from "../config/taller.js"
import { estadoTexto } from "../config/catalogs.js"
import { useTurnos } from "../hooks/useTurnos.js"
import { informesGuardia } from "../logic/guardia.js"
import { puede } from "../logic/acceso.js"
import { C, cardStyle, ghostButtonStyle } from "../styles/theme.js"
import { fmtTurno } from "../utils/formatters.js"
const th = { textAlign: "left", fontSize: 12, color: "var(--c-sub,#a3a9bf)", padding: "10px 12px" }, td = { padding: 12, borderTop: `1px solid ${C.border}`, verticalAlign: "top" }
// Solo equipos mojados que entraron por la guardia de 24 horas. Los turnos del local están aparte
export function GuardiaPanel(props) {
  const { turnos, reps, ops, perfil, setTab, toast, avisarCliente } = props, acciones = useTurnos(props), link = enlace("guardia")
  const [listos, setListos] = useState(false)
  const pagos = turnos.filter(t => t.guardia && t.estado === "A confirmar"), retirar = turnos.filter(t => t.guardia && t.estado === "Confirmado")
  const { deben, entregados } = informesGuardia(turnos, reps), filas = listos ? entregados : deben
  return <div style={{ maxWidth: 1000, margin: "0 auto" }}>
    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}><div style={{ flex: 1, fontSize: 20, fontWeight: 800 }}>🚨 Guardia 24 h: equipos mojados</div>
      <button style={{ ...ghostButtonStyle, color: C.text }} onClick={() => navigator.clipboard?.writeText(link).then(() => toast("Link de la guardia copiado"))}>🔗 Copiar link de la guardia</button></div>
    <p style={{ color: "var(--c-sub,#a3a9bf)", margin: "0 0 16px" }}>Los turnos para reparaciones comunes están en <button onClick={() => setTab("agenda")} style={{ background: "none", border: "none", color: C.accent, textDecoration: "underline", cursor: "pointer", font: "inherit", padding: 0 }}>Turnos</button>.</p>
    <DeGuardia {...props} sinInformes />
    {[["💰 Pagos para revisar", pagos], ["🛵 Para ir a buscar", retirar]].map(([t, l]) => l.length > 0 && <section key={t} style={{ marginBottom: 20 }}><h2 style={{ fontSize: 15, margin: "0 0 8px" }}>{t} ({l.length})</h2>{l.map(x => <TarjetaTurno key={x.id} t={x} {...props} acciones={acciones} />)}</section>)}
    <section><div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 8 }}><h2 style={{ fontSize: 15, margin: 0, flex: 1 }}>📝 Informes de guardia</h2>{[[false, `Para entregar (${deben.length})`], [true, `Entregados (${entregados.length})`]].map(([v, t]) => <button key={t} aria-pressed={listos === v} style={{ ...ghostButtonStyle, padding: "7px 12px", ...(listos === v ? { color: C.accent, borderColor: C.accent } : {}) }} onClick={() => setListos(v)}>{t}</button>)}</div>
      {!filas.length ? <Empty icon="📝" text={listos ? "Todavía no hay informes entregados esta semana" : "No hay informes pendientes"} /> : <div style={{ ...cardStyle, padding: 0, overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", minWidth: 640 }}><thead><tr>{["Orden", "Equipo", "Técnico", "Entró", listos ? "Resultado" : "Hay que entregarlo", ""].map((x, i) => <th key={i} scope="col" style={th}>{x}</th>)}</tr></thead>
        <tbody>{filas.map(({ r, vence, horas }) => <tr key={r.id}><td style={td}><b>{r.nro_orden}</b><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>{r.cliente_nombre}</div></td><td style={td}>{r.marca} {r.modelo}</td><td style={td}>{ops.find(o => o.id === r.operario_id)?.nombre || "Sin asignar"}</td><td style={td}>{fmtTurno(r.created_at)}</td>
          <td style={td}>{listos ? estadoTexto(r.estado) : <><b style={{ color: horas < 6 ? "#ff8fa3" : C.warn }}>{horas < 0 ? "Se pasó el plazo de 24 h" : horas < 1 ? "Queda menos de 1 hora" : `Quedan ${horas} h`}</b><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>{fmtTurno(vence)}</div></>}</td>
          <td style={{ ...td, textAlign: "right" }}>{listos && r.cliente_tel && puede(perfil, "recepcion") ? <button style={{ ...ghostButtonStyle, color: "#25d366", borderColor: "#25d366" }} onClick={() => avisarCliente(r)}>📲 Avisar</button> : null}</td></tr>)}</tbody></table></div>}
    </section>
  </div>
}
