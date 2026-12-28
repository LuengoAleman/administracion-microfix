import { useState } from "react"
import { estadoTexto, WHATSAPP } from "../../config/catalogs.js"
import { misOrdenes } from "../../services/consultaService.js"
import { C, cardStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { fmtMoney, waLink } from "../../utils/formatters.js"

const suave = "var(--c-sub,#a3a9bf)"
const grande = { ...inputStyle, fontSize: 16, padding: 13 }
export function textoPrecio(o) {
  if (o.sin_reparacion) return ["Sin costo", "Lo retiraste sin reparar."]
  if (o.presupuesto === "Rechazado") return ["No aceptaste el presupuesto", ""]
  if (!o.total) return o.irreparable ? ["Sin cargo", ""] : ["Todavía sin presupuesto", "Te avisamos cuando el técnico lo revise."]
  if (o.irreparable) return [fmtMoney(o.total), "Es el costo de la revisión."]
  if (o.presupuesto) return [fmtMoney(o.total), o.presupuesto === "Enviado" ? "Falta que lo aceptes." : ""]
  return [fmtMoney(o.total), o.estado === "Ingresado" || o.estado === "Diagnosticando" ? "Es un valor inicial: se confirma después de revisarlo." : ""]
}

// El precio solo se muestra si el DNI y el celular son los registrados
export function VerPrecio({ dni: inicial }) {
  const [f, setF] = useState({ dni: inicial || "", telefono: "" })
  const [res, setRes] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  async function buscar(e) {
    e.preventDefault(); setOcupado(true)
    const { data, error } = await misOrdenes(f.dni, f.telefono)
    setOcupado(false); setRes(error ? { error: "conexion" } : data)
  }
  if (res?.ordenes) return <div>{res.ordenes.map(o => {
    const [precio, nota] = textoPrecio(o), saldo = o.total ? Math.max(0, o.total - o.pagado) : 0
    const responder = o.presupuesto === "Enviado" && o.estado === "Presupuestado"
    return <div key={o.codigo} style={{ ...cardStyle, marginBottom: 12, borderColor: responder ? C.accent : C.border }}>
      <div style={{ fontSize: 13, color: suave }}>{o.nro_orden} · {estadoTexto(o.estado)}</div>
      <div style={{ fontWeight: 700, margin: "4px 0" }}>{o.equipo} · {o.tipo}</div>
      <div style={{ fontSize: o.total ? 26 : 18, fontWeight: 800, color: o.total ? C.accent : C.text }}>{precio}</div>
      {nota && <div style={{ fontSize: 13, color: suave }}>{nota}</div>}
      {o.total > 0 && o.pagado > 0 && <div style={{ fontSize: 14, marginTop: 4 }}>Pagaste {fmtMoney(o.pagado)} · {saldo ? <b>te falta {fmtMoney(saldo)}</b> : <b>está todo pago ✅</b>}</div>}
      <a href={`/?o=${o.codigo}`} style={{ ...primaryButtonStyle, display: "block", textAlign: "center", textDecoration: "none", padding: 13, marginTop: 12 }}>{responder ? "Ver y responder el presupuesto" : "Ver detalle"}</a>
    </div>
  })}</div>
  return <form onSubmit={buscar} style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: 10 }}>
    <b>💰 ¿Cuánto sale?</b>
    <span style={{ fontSize: 13, color: suave }}>Para cuidar tus datos, el precio se ve con el DNI y el celular que nos dejaste.</span>
    <input aria-label="DNI registrado" inputMode="numeric" value={f.dni} onChange={e => setF({ ...f, dni: e.target.value })} placeholder="DNI" required maxLength={12} style={grande} />
    <input aria-label="Celular registrado" type="tel" value={f.telefono} onChange={e => setF({ ...f, telefono: e.target.value })} placeholder="Celular con código de área" required maxLength={20} style={grande} />
    {res?.error && <div role="alert" style={{ color: "#ff8fa3", fontSize: 14 }}>{res.error === "intentos" ? "Hubo muchos intentos. Probá de nuevo en media hora." : res.error === "conexion" ? "No pudimos consultar ahora. Probá en un rato." : "No encontramos una reparación con ese DNI y ese celular."} <a href={waLink(WHATSAPP, "Hola! Quiero saber cuánto sale mi reparación y no puedo verlo en la web.")} target="_blank" rel="noreferrer" style={{ color: "#25d366" }}>Escribinos por WhatsApp</a></div>}
    <button disabled={ocupado} style={{ ...primaryButtonStyle, padding: 14, fontSize: 16 }}>{ocupado ? "Buscando..." : "Ver precio"}</button>
  </form>
}
