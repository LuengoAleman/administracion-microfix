import { AREA } from "../config/areas.js"
import { estadoTexto } from "../config/catalogs.js"
import { areaAlCambiarEstado, intervieneEn } from "../logic/areas.js"
import { conMonto, leerMonto, saldoDe, sinPrecio } from "../logic/cierre.js"
import { registrarCaja } from "../services/cajaService.js"
import { updateReparacion } from "../services/reparacionesService.js"
import { textoError } from "../utils/errores.js"
import { fmtMoney, linkOrden, waLink } from "../utils/formatters.js"

// Acciones sobre una orden, iguales en el tablero y en la lista de reparaciones.
export function useOrdenes({ reps, setReps, ops, reload, toast, asigna, perfil, pagos }) {
  async function guardar(r, cambios, aviso) {
    const { data, error } = await updateReparacion(r.id, cambios)
    if (error) { toast(textoError(error), "err"); return null }
    setReps(rs => rs.map(x => x.id === r.id ? data : x))
    if (data.stock_descontado !== r.stock_descontado) reload()
    toast(aviso)
    return data
  }
  // El técnico no cambia solo: ni por el estado ni por el área. Lo elige una persona
  const cambiarArea = (r, area) => guardar(r, { area }, `${r.nro_orden} pasó a ${AREA[area].label}`)
  const cambiarTecnico = (r, id) => guardar(r, { operario_id: id || null }, id ? `${r.nro_orden}: ahora la tiene ${ops.find(o => o.id === id)?.nombre}` : `${r.nro_orden} quedó sin técnico`)
  // Nada sale del local en $0 sin que alguien lo decida
  async function pedirPrecio(r) {
    const texto = prompt(`${r.nro_orden} no tiene precio cargado.\n\n¿Cuánto vale la reparación? Si va sin cargo, escribí 0.`, "")
    if (texto === null) return null
    const monto = leerMonto(texto)
    if (monto === null) { toast("No se entregó: escribí el monto, o 0 si va sin cargo", "err"); return null }
    if (monto > 0) return guardar(r, conMonto(r, monto), `${r.nro_orden}: precio ${fmtMoney(monto)}`)
    const motivo = prompt("¿Por qué va sin cargo?", "Garantía")?.trim()
    if (!motivo) { toast("No se entregó: falta el motivo del sin cargo", "err"); return null }
    return guardar(r, { notas: [r.notas, `Entregado sin cargo: ${motivo.slice(0, 200)}.`].filter(Boolean).join("\n") }, `${r.nro_orden}: sin cargo`)
  }
  async function cambiarEstado(r, estado, cobrado) {
    if (estado === "Entregado" && !cobrado && sinPrecio(r)) { r = await pedirPrecio(r); if (!r) return null }
    const saldo = saldoDe(r, pagos), ajena = intervieneEn(r, estado, perfil)
    let motivo
    if (ajena) {
      motivo = prompt(`Esta orden la tiene ${ops.find(o => o.id === r.operario_id)?.nombre || "otro técnico"}. Queda registrado que la cerraste vos.\n\n¿Por qué la cerrás?`, "El técnico no está")?.trim()
      if (motivo === undefined) return null
    }
    if (estado === "Entregado" && !cobrado && saldo > 0 && !confirm(`Falta cobrar ${fmtMoney(saldo)}. ¿Entregar igual?\n\nSi lo cobrás ahora, tocá Cancelar y usá «Cobrar».`)) return null
    return guardar(r, { estado, area: areaAlCambiarEstado(r, estado), ...(ajena ? { asistencia_motivo: motivo.slice(0, 200) } : {}) }, `${r.nro_orden}: ${estadoTexto(estado)}`)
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
  return { cancelarOrden, guardarCambios: guardar, cambiarArea, cambiarTecnico, cambiarEstado, marcarAvisado, avisarCliente }
}
