import { AREA } from "../config/areas.js"
import { estadoTexto } from "../config/catalogs.js"
import { areaAlCambiarEstado, elegirOperario, enTrabajo } from "../logic/areas.js"
import { saldoDe } from "../logic/cierre.js"
import { registrarCaja } from "../services/cajaService.js"
import { updateReparacion } from "../services/reparacionesService.js"
import { textoError } from "../utils/errores.js"
import { fmtMoney, linkOrden, waLink } from "../utils/formatters.js"

// Acciones sobre una orden, iguales en el tablero y en la lista de reparaciones.
export function useOrdenes({ reps, setReps, ops, reload, toast, asigna, pagos }) {
  async function guardar(r, cambios, aviso) {
    const { data, error } = await updateReparacion(r.id, cambios)
    if (error) { toast(textoError(error), "err"); return null }
    setReps(rs => rs.map(x => x.id === r.id ? data : x))
    if (data.stock_descontado !== r.stock_descontado) reload()
    toast(aviso)
    return data
  }
  // Cambiar el estado nunca le saca la orden a quien la tiene. Solo se elige técnico si no hay ninguno, o si recepción la pasa a otra área
  function cambiarArea(r, area) {
    const operario_id = asigna ? elegirOperario(ops, reps, area, r.operario_id) : r.operario_id, otro = operario_id !== r.operario_id && ops.find(o => o.id === operario_id)?.nombre
    return guardar(r, { area, operario_id }, `${r.nro_orden} pasó a ${AREA[area].label}${otro ? `. Ahora la tiene ${otro}` : ""}`)
  }
  function cambiarEstado(r, estado, cobrado) {
    const saldo = saldoDe(r, pagos)
    if (estado === "Entregado" && !cobrado && saldo > 0 && !confirm(`Falta cobrar ${fmtMoney(saldo)}. ¿Entregar igual?`)) return null
    const area = areaAlCambiarEstado(r, estado)
    return guardar(r, { estado, area, ...(asigna && !r.operario_id && enTrabajo({ estado }) ? { operario_id: elegirOperario(ops, reps, area) } : {}) }, `${r.nro_orden}: ${estadoTexto(estado)}`)
  }
  // Si el equipo espera en el mostrador, avisarle lo pasa a "Cliente notificado"
  const marcarAvisado = r => guardar(r, { ...(asigna && r.estado === "Listo para retirar" ? { estado: "Cliente notificado" } : {}), ultima_novedad: new Date().toISOString() }, "Novedad registrada")
  // Abre WhatsApp con el mensaje escrito; el envío lo confirma la persona.
  function avisarCliente(r) {
    const equipo = [r.marca, r.modelo].filter(Boolean).join(" ")
    const texto = r.presupuesto_estado === "Enviado" ? `Ya tenemos el presupuesto de tu ${equipo}: *${fmtMoney(r.precio_total)}*. Podés aceptarlo desde el link.` : r.irreparable ? `Lamentablemente tu ${equipo} no se pudo reparar. Ya podés pasar a retirarlo.` : ["Listo para retirar", "Cliente notificado"].includes(r.estado) ? `Tu ${equipo} ya está listo para retirar ✅` : `Tu ${equipo} está en este estado: *${estadoTexto(r.estado)}*`
    window.open(waLink(r.cliente_tel, `Hola ${r.cliente_nombre}! ${texto}\nOrden: ${r.nro_orden}\nSeguila cuando quieras en ${linkOrden(r)}`), "_blank")
    return marcarAvisado(r)
  }
  // El cliente decide no dejarlo o se arrepiente
  async function cancelarOrden(r) {
    const motivo = prompt(`${r.nro_orden}: ¿por qué se lo lleva sin reparar?`, "El cliente decidió no dejarlo")?.trim()
    if (!motivo) return null
    const data = await guardar(r, { estado: "Entregado", sin_reparacion: true, motivo_cancelacion: motivo }, `${r.nro_orden}: entregado sin reparación`)
    if (!data) return null
    const pagado = pagos[r.id] || 0
    if (pagado > 0 && confirm(`Había dejado ${fmtMoney(pagado)}. ¿Se los devolvés ahora en efectivo?\n\nAceptar: queda registrada la salida en tu caja.\nCancelar: no se devuelve, o lo cargás después en Caja.`)) {
      const { error } = await registrarCaja({ tipo: "Egreso", monto: pagado, medio: "Efectivo", concepto: `Devolución ${r.nro_orden} · ${r.cliente_nombre}`, reparacion: r.id })
      toast(error ? textoError(error) : "Devolución registrada en la caja", error ? "err" : undefined)
    }
    reload()
    return data
  }
  return { cancelarOrden, guardarCambios: guardar, cambiarArea, cambiarEstado, marcarAvisado, avisarCliente }
}
