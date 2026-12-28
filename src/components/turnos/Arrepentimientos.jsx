import { resolverArrepentimiento } from "../../services/guardiaService.js"
import { C, cardStyle, ghostButtonStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
import { fmtTurno, waLink } from "../../utils/formatters.js"

// Clientes que apretaron el botón de arrepentimiento: hay 24 horas para contestar
export function Arrepentimientos({ arrepentimientos = [], turnos, reload, toast }) {
  if (!arrepentimientos.length) return null
  async function resolver(a, devuelto) {
    const r = prompt(devuelto ? "¿Cómo se le devolvió la plata? Anotá también la salida en Caja." : "¿Por qué no corresponde? Por ejemplo: la limpieza ya estaba hecha.")
    if (!r) return
    const { error } = await resolverArrepentimiento(a.id, devuelto, r)
    if (error) return toast(textoError(error), "err")
    window.open(waLink(a.telefono, `Hola ${a.nombre}! Sobre tu pedido de arrepentimiento ${a.numero}: ${r}`), "_blank"); toast("Pedido resuelto"); await reload()
  }
  return <section style={{ marginBottom: 20 }}><h2 style={{ fontSize: 14, margin: "0 0 8px" }}>↩️ Pedidos de arrepentimiento ({arrepentimientos.length})</h2>
    {arrepentimientos.map(a => { const t = turnos.find(x => x.id === a.turno_id); return <div key={a.id} style={{ ...cardStyle, padding: 14, marginBottom: 8, borderColor: C.danger, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
      <div style={{ flex: 1, minWidth: 220 }}><b>{a.numero} · {a.nombre}</b><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>{a.telefono} · pedido el {fmtTurno(a.created_at)} · contestar dentro de las 24 h</div>
        {t && <div style={{ fontSize: 13 }}>{t.servicio} · <b>{t.reparacion_id ? "el equipo ya ingresó: fijate si la limpieza está hecha" : "todavía no ingresó: corresponde devolver"}</b></div>}{a.detalle && <div style={{ fontSize: 13 }}>{a.detalle}</div>}</div>
      <button style={primaryButtonStyle} onClick={() => resolver(a, true)}>Se devolvió</button><button style={ghostButtonStyle} onClick={() => resolver(a, false)}>No corresponde</button>
    </div> })}</section>
}
