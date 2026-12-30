import { compraAbierta } from "../logic/compras.js"
import { areaDe, enTrabajo } from "../logic/areas.js"
import { buscarCliente } from "../logic/clientes.js"
import { consultarRepuesto } from "../logic/repuestos.js"
import { createCliente, saveCliente } from "../services/clientesService.js"
import { deleteCompra, saveCompra } from "../services/comprasService.js"
import { saveReparacion } from "../services/reparacionesService.js"
import { today } from "../utils/formatters.js"

const TEXTOS = ["nro_orden", "cliente_nombre", "cliente_tel", "cliente_email", "marca", "modelo", "tipo", "descripcion", "notas", "estado"]
const OPCIONALES = ["imei", "condiciones", "accesorios", "estado_equipo", "recepcion", "urgente_motivo", "urgente_hasta", "diagnostico", "info_cliente", "presupuesto_estado", "presupuesto_fecha", "ultima_novedad", "proveedor_pieza", "calidad_pieza"]

// Guarda cliente, orden y pedido de compra. La usan el ingreso, la edición y el técnico.
export function useGuardarOrden({ reps, setReps, clients, setClients, stock, compras, setCompras, reload, uid, recepcion, repuestos = true }) {
  // Pase lo que pase, quien llama recibe la orden guardada o el motivo por el que no se guardó
  async function guardarOrden(form, id) {
    try {
      const res = await intentar(form, id)
      return res.data || res.error ? res : { error: { message: "la base no confirmó la orden" } }
    } catch (error) { console.error(error); return { error } }
  }
  async function intentar(form, id) {
    const repuesto = consultarRepuesto({ ...form, id }, stock, reps)
    const datos = { nombre: form.cliente_nombre?.trim(), telefono: form.cliente_tel || "", email: form.cliente_email || "", dni: form.cliente_dni || null }
    if (form.cliente_tipo) datos.tipo = form.cliente_tipo
    // El técnico no toca los datos del cliente
    let cliente = recepcion ? buscarCliente(form, clients) : { id: form.cliente_id || null, dni: form.cliente_dni }
    if (!cliente) {
      const { data, error } = await createCliente({ user_id: uid, ...datos })
      if (error) return { error }
      cliente = data; setClients(cs => [data, ...cs])
    } else if (recepcion && ((datos.dni && !cliente.dni) || (datos.telefono && !cliente.telefono))) {
      const { data, error } = await saveCliente({ dni: cliente.dni || datos.dni, telefono: cliente.telefono || datos.telefono }, cliente.id)
      if (error) return { error }
      setClients(cs => cs.map(c => c.id === data.id ? data : c))
    }
    const activa = enTrabajo(form)
    const rechazada = form.presupuesto_estado === "Rechazado"
    const pideRepuesto = repuestos && activa && !form.stock_descontado && !rechazada
    const payload = {
      user_id: uid, cliente_id: cliente.id, area: areaDe(form), operario_id: form.operario_id || null, fecha: form.fecha || today(),
      stock_id: !pideRepuesto ? form.stock_id || null : ["hay", "ultima"].includes(repuesto.estado) ? repuesto.item.id : null,
      ...Object.fromEntries(TEXTOS.map(k => [k, form[k] || ""])), ...Object.fromEntries(OPCIONALES.map(k => [k, form[k] || null])),
      cliente_dni: form.cliente_dni || cliente.dni || null, sin_repuesto: !!form.sin_repuesto, urgente: !!form.urgente,
      ...Object.fromEntries(["costo_pieza", "precio_mo", "precio_total", "sena", "recargo"].map(k => [k, Number(form[k]) || 0])),
    }
    const { data, error } = await saveReparacion(payload, id)
    if (error) return { error }
    setReps(rs => id ? rs.map(r => r.id === id ? data : r) : [data, ...rs])
    const errorCompra = pideRepuesto ? await sincronizarCompra(data, repuesto, form.turno_id) : null
    if (!activa) {
      const previa = compras.find(c => c.reparacion_id === data.id && c.estado === "Pendiente")
      if (previa && !(await deleteCompra(previa.id)).error) setCompras(cs => cs.filter(c => c.id !== previa.id))
    }
    if (data.stock_descontado && !form.stock_descontado) reload()
    return { data, repuesto, errorCompra, comprar: pideRepuesto && repuesto.estado === "comprar" }
  }
  // Crea, corrige o quita el pedido de compra según lo que necesita la orden
  async function sincronizarCompra(rep, repuesto, turno_id) {
    const previa = compras.find(c => (c.reparacion_id === rep.id || (turno_id && c.turno_id === turno_id)) && c.estado !== "Recibido")
    if (repuesto.estado === "comprar") {
      const pedido = { descripcion: [repuesto.descripcion, rep.calidad_pieza].filter(Boolean).join(" · "), categoria: repuesto.categoria, modelo: repuesto.modelo, stock_id: repuesto.item?.id || null, ...(turno_id ? { reparacion_id: rep.id } : {}), ...(rep.proveedor_pieza ? { proveedor: rep.proveedor_pieza } : {}) }
      if (previa && previa.estado !== "Pendiente") return null
      const { data, error } = await saveCompra(previa ? pedido : { user_id: uid, reparacion_id: rep.id, ...pedido }, previa?.id)
      if (error) return error
      setCompras(cs => previa ? cs.map(c => c.id === data.id ? data : c) : [...cs, data])
    } else if (previa?.estado === "Pendiente") {
      const { error } = await deleteCompra(previa.id)
      if (error) return error
      setCompras(cs => cs.filter(c => c.id !== previa.id))
    }
    if (repuesto.estado === "ultima" && !compras.some(c => c.stock_id === repuesto.item.id && compraAbierta(c))) {
      const { data, error } = await saveCompra({ user_id: uid, stock_id: repuesto.item.id, descripcion: `Reponer: ${repuesto.item.nombre}`, categoria: repuesto.categoria, modelo: repuesto.modelo })
      if (error) return error
      setCompras(cs => [...cs, data])
    }
    return null
  }
  return guardarOrden
}
