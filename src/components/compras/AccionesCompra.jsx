import { useState } from "react"
import { cuandoRecordar, linkRepuesto, proveedoresPara, textoPedido } from "../../logic/proveedores.js"
import { C, dangerButtonStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { fmtTurno, waLink } from "../../utils/formatters.js"
import { compraUrgente } from "../../logic/urgencia.js"
import { MarcarUrgente, ROJO } from "../urgente/Urgente.jsx"
import { MandarBuscar } from "../viajes/MandarBuscar.jsx"
import { ElegirTecnico } from "../common/ElegirTecnico.jsx"
import { enTrabajo } from "../../logic/areas.js"
import { AutoInput } from "../common/AutoInput.jsx"
import { FieldGroup } from "../common/FieldGroup.jsx"
import { MontoInput } from "../common/MontoInput.jsx"
const RECORDAR = [["3h", "En 3 horas"], ["1d", "Mañana a las 10"], ["3d", "En 3 días"], ["7d", "En una semana"]]
// Qué hacer con un repuesto: buscarlo en la web, consultarlo por WhatsApp, pedirlo, recibirlo o dejar de buscarlo
export function AccionesCompra({ c, proveedores, taller, gerente, ocupada, cambiar, recibir, consultado, verProveedores, reps, ops, viaje, reload, toast }) {
  const [modo, setModo] = useState("")
  const [p, setP] = useState({ proveedor: c.proveedor || "", llega_el: c.llega_el || "" })
  const [costo, setCosto] = useState(0)
  // El repuesto de una orden no se recibe sin decir quién la va a reparar
  const orden = reps.find(r => r.id === c.reparacion_id && enTrabajo(r)), [tecnico, setTecnico] = useState("")
  const lista = proveedoresPara(proveedores, c.categoria)
  const grande = (id, icono, texto, color) => <button aria-expanded={modo === id} onClick={() => setModo(modo === id ? "" : id)} style={{ ...ghostButtonStyle, flex: "1 1 150px", padding: "14px 12px", fontSize: 15, fontWeight: 800, color, borderColor: color, background: modo === id ? C.surface : "none" }}>{icono} {texto}</button>
  const con = modo === "web" ? lista.filter(x => x.web || x.buscar) : lista.filter(x => x.telefono)
  const enlace = x => modo === "web" ? linkRepuesto(x, c.descripcion) : waLink(x.telefono, textoPedido(c, x.nombre, taller))
  return <div style={{ padding: "4px 0 8px" }}>
    {c.estado === "Pedido" && <div data-campos style={{ display: "flex", gap: 10, alignItems: "end", flexWrap: "wrap", marginBottom: 12 }}>
      <FieldGroup label="Costo por unidad ($)"><MontoInput aria-label="Costo por unidad" value={costo} onChange={setCosto} style={{ width: 130 }} /></FieldGroup>{orden && <FieldGroup label={`¿Quién repara la ${orden.nro_orden}?`}><ElegirTecnico aria-label="Técnico que recibe el repuesto y la orden" {...{ ops, reps }} valor={tecnico} actual={orden.operario_id} onCambio={setTecnico} style={{ width: 230 }} /></FieldGroup>}<button data-principal style={{ ...primaryButtonStyle, opacity: orden && !tecnico ? .5 : 1 }} disabled={ocupada || (orden && !tecnico)} onClick={() => recibir(c, costo, orden && tecnico)}>{orden ? "✓ Llegó: dárselo con la orden" : "✓ Llegó: sumar al stock"}</button>
      <FieldGroup label="Cambió la fecha"><input aria-label="Nueva fecha de llegada" type="date" value={p.llega_el} onChange={e => { setP({ ...p, llega_el: e.target.value }); if (e.target.value) cambiar(c, { llega_el: e.target.value }, "Fecha cambiada") }} style={{ ...inputStyle, width: 150 }} /></FieldGroup></div>}
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{grande("web", "🌐", "Web", "#7fb0ff")}{grande("wa", "📲", "WhatsApp", "#25d366")}{c.estado !== "Pedido" && grande("pedido", "🚚", "Ya lo pedí", C.accent)}{grande("buscar", "🛵", viaje ? "Cambiar viaje" : "Mandar a buscar", "#ffb347")}{grande("no", "🚫", "No se consigue", "#ff8fa3")}{!c.reparacion_id && grande("urge", "🔥", compraUrgente(c) ? "Cambiar urgencia" : "Es urgente", ROJO)}</div>
    {modo === "buscar" && <MandarBuscar {...{ c, proveedores, viaje, reload, toast }} />}
    {modo === "urge" && <MarcarUrgente orden={c} reps={reps} onCerrar={() => setModo("")} onGuardar={async x => { await cambiar(c, x.urgente ? x : { urgente: false, urgente_motivo: null, urgente_hasta: null }, x.urgente ? "Compra marcada urgente" : "Ya no es urgente"); setModo("") }} />}
    {(modo === "web" || modo === "wa") && <div style={{ marginTop: 12 }}>
      {con.length ? <><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", marginBottom: 6 }}>{modo === "web" ? "Se abre la página del proveedor. Si tiene la búsqueda cargada, ya con el repuesto." : "Se abre el chat con la consulta escrita. Vos tocás enviar."}</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{con.map(x => <a key={x.id} href={enlace(x)} target="_blank" rel="noreferrer" title={x.notas || undefined} onClick={() => consultado(c, x.nombre, modo === "web" ? "Web" : "WhatsApp")} style={{ ...ghostButtonStyle, color: C.text, textDecoration: "none", borderColor: x.coincide ? (modo === "web" ? "#7fb0ff" : "#25d366") : C.border, opacity: x.coincide ? 1 : .7 }}>{x.nombre} ↗</a>)}</div></>
        : <p style={{ margin: 0 }}>No hay proveedores con {modo === "web" ? "página" : "WhatsApp"} cargados. {gerente ? <button style={{ ...ghostButtonStyle, color: C.accent }} onClick={verProveedores}>Cargar proveedor</button> : "Pedile al gerente que los cargue."}</p>}</div>}
    {modo === "pedido" && <div data-campos style={{ display: "flex", gap: 10, alignItems: "end", flexWrap: "wrap", marginTop: 12 }}>
      <FieldGroup label="Proveedor"><div style={{ width: 190 }}><AutoInput aria-label="Proveedor" value={p.proveedor} onChange={v => setP({ ...p, proveedor: v })} options={lista.map(x => x.nombre)} placeholder="¿A quién?" /></div></FieldGroup>
      <FieldGroup label="¿Cuándo llega?"><input aria-label="Llega el" type="date" value={p.llega_el} onChange={e => setP({ ...p, llega_el: e.target.value })} style={{ ...inputStyle, width: 150 }} /></FieldGroup>
      <button data-principal style={primaryButtonStyle} disabled={ocupada} onClick={() => cambiar(c, { estado: "Pedido", proveedor: p.proveedor.trim() || null, llega_el: p.llega_el || null }, "Marcada en camino")}>Guardar pedido</button></div>}
    {modo === "no" && <div style={{ marginTop: 12 }}><b>¿Seguimos buscándolo?</b><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", margin: "2px 0 8px" }}>Te avisamos para volver a intentar y el técnico se entera de la demora.</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{RECORDAR.map(([id, t]) => <button key={id} disabled={ocupada} style={{ ...ghostButtonStyle, color: C.text }} onClick={() => cambiar(c, { estado: "No se consigue", recordar_el: cuandoRecordar(id) }, `Te lo recordamos: ${t.toLowerCase()}`)}>⏰ {t}</button>)}
        <button disabled={ocupada} style={dangerButtonStyle} onClick={() => confirm(`¿Cancelar la compra de «${c.descripcion}»?${c.reparacion_id ? "\n\nEl técnico y recepción reciben el aviso para hablar con el cliente." : ""}`) && cambiar(c, { estado: "Cancelada" }, "Compra cancelada")}>Cancelar la compra</button></div></div>}
    {c.consultados?.length > 0 && <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", marginTop: 12 }}>Ya consultaste: {c.consultados.slice(-6).map(x => `${x.proveedor} por ${x.medio} (${fmtTurno(x.cuando)})`).join(" · ")}</div>}
  </div>
}
