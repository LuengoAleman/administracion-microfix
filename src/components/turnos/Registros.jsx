import { enlace } from "../../config/taller.js"
import { useState } from "react"
import { resolverRegistro } from "../../services/turnosService.js"
import { C, cardStyle, dangerButtonStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
import { fmtTurno, waLink } from "../../utils/formatters.js"

// Personas nuevas que pidieron el alta desde la web
export function Registros({ registros, reload, toast }) {
  const [ocupado, setOcupado] = useState(null)
  const lista = registros.filter(r => r.estado === "Pendiente")
  if (!lista.length) return null
  async function resolver(r, aprobar) {
    const motivo = aprobar ? null : prompt("¿Por qué no lo registrás? Queda anotado para el equipo.", "Datos incorrectos")
    if (!aprobar && !motivo) return
    setOcupado(r.id)
    const { data, error } = await resolverRegistro(r.id, aprobar, motivo)
    setOcupado(null)
    if (error) return toast(textoError(error), "err")
    if (aprobar) {
      const texto = data?.codigo ? `Ya estás registrado ✅ Te guardamos el turno: *${fmtTurno(r.pedido.inicio)}*. Entrá acá para abonar la seña y confirmarlo:\n${enlace(`t=${data.codigo}`)}` : `Ya estás registrado ✅ ${data?.error ? "Ese horario se ocupó. " : ""}Elegí tu turno acá:\n${enlace("turno")}`
      window.open(waLink(r.telefono, `Hola ${r.nombre}! ${texto}`), "_blank")
      toast(data?.codigo ? "Registrado y con turno guardado" : "Registrado: tiene que elegir otro horario")
    } else toast("Registro rechazado")
    await reload()
  }
  return <section style={{ marginBottom: 20 }}><h2 style={{ fontSize: 14, margin: "0 0 8px" }}>🙋 Clientes nuevos por confirmar ({lista.length})</h2>
    {lista.map(r => <div key={r.id} style={{ ...cardStyle, padding: 14, marginBottom: 8, borderColor: C.warn, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
      <div style={{ flex: 1, minWidth: 220 }}><b>{r.nombre}</b><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>DNI {r.dni} · {r.telefono}</div>
        {r.pedido.inicio && <div style={{ fontSize: 13, marginTop: 3 }}>Quiere: <b>{r.pedido.servicio_nombre}</b> · {[r.pedido.marca, r.pedido.modelo].filter(Boolean).join(" ")} · {fmtTurno(r.pedido.inicio)}</div>}{r.retiro && <div style={{ fontSize: 13 }}>🛵 {r.retiro}{r.pedido.retira_desde && ` · retirar ${fmtTurno(r.pedido.retira_desde)}`}</div>}</div>
      <button style={primaryButtonStyle} disabled={ocupado === r.id} onClick={() => resolver(r, true)}>Registrar y avisar</button><button style={dangerButtonStyle} disabled={ocupado === r.id} onClick={() => resolver(r, false)}>Rechazar</button>
    </div>)}</section>
}
