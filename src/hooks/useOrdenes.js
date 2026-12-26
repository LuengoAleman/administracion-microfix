import { AREA } from "../config/areas.js"
import { areaAlCambiarEstado, elegirOperario } from "../logic/areas.js"
import { updateReparacion } from "../services/reparacionesService.js"
import { textoError } from "../utils/errores.js"
import { fmtMoney, linkOrden, waLink } from "../utils/formatters.js"

// Acciones sobre una orden, iguales en el tablero y en la lista de reparaciones.
export function useOrdenes({ reps, setReps, ops, reload, toast, asigna }) {
  async function guardar(r, cambios, aviso) {
    const { data, error } = await updateReparacion(r.id, cambios)
    if (error) { toast(textoError(error), "err"); return null }
    setReps(rs => rs.map(x => x.id === r.id ? data : x))
    if (data.stock_descontado && !r.stock_descontado) reload()
    toast(aviso)
    return data
  }
  // Solo recepción reasigna; el técnico conserva sus órdenes
  const conArea = (r, area) => asigna ? { area, operario_id: elegirOperario(ops, reps, area, r.operario_id) } : { area }
  const cambiarArea = (r, area) => guardar(r, conArea(r, area), `${r.nro_orden} pasó a ${AREA[area].label}`)
  const cambiarEstado = (r, estado) => guardar(r, { estado, ...conArea(r, areaAlCambiarEstado(r, estado)) }, `${r.nro_orden}: ${estado}`)
  const marcarAvisado = r => guardar(r, { ultima_novedad: new Date().toISOString() }, "Novedad registrada")
  // Abre WhatsApp con el mensaje escrito; el envío lo confirma la persona.
  function avisarCliente(r) {
    const equipo = [r.marca, r.modelo].filter(Boolean).join(" ")
    const texto = r.presupuesto_estado === "Enviado" ? `Ya tenemos el presupuesto de tu ${equipo}: *${fmtMoney(r.precio_total)}*. Podés aceptarlo desde el link.` : r.estado === "Listo" ? `Tu ${equipo} ya está listo para retirar ✅` : `Tu ${equipo} está en este estado: *${r.estado}*`
    window.open(waLink(r.cliente_tel, `Hola ${r.cliente_nombre}! ${texto}\nOrden: ${r.nro_orden}\nSeguila cuando quieras en ${linkOrden(r)}`), "_blank")
    return marcarAvisado(r)
  }
  return { guardarCambios: guardar, cambiarArea, cambiarEstado, marcarAvisado, avisarCliente }
}
