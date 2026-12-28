import { enlace } from "../config/taller.js"
import { useState } from "react"
import { areaPorTipo, elegirOperario } from "../logic/areas.js"
import { paraFecha } from "../logic/presencia.js"
import { compraDe, repuestoTurno } from "../logic/compras.js"
import { saveCompra } from "../services/comprasService.js"
import { updateTurno, verComprobante } from "../services/turnosService.js"
import { textoError } from "../utils/errores.js"
import { fmtTurno, waLink } from "../utils/formatters.js"

// Acciones de los turnos. Las usan la pantalla Turnos y el Dashboard.
export function useTurnos({ turnos, setTurnos, ops, reps, stock, compras, setCompras, toast, uid }) {
  const [elegido, setElegido] = useState({})
  const [ocupado, setOcupado] = useState(null)
  const operarioDe = t => elegido[t.id] ?? (t.estado === "Confirmado" ? t.operario_id : elegirOperario(paraFecha(ops, t.inicio), reps, areaPorTipo(t.tipo), t.operario_id)) ?? ""
  const elegirTecnico = (t, id) => setElegido(x => ({ ...x, [t.id]: id }))
  async function cambiar(t, cambios, aviso) {
    setOcupado(t.id)
    const { data, error } = await updateTurno(t.id, cambios)
    setOcupado(null)
    if (error) { toast(textoError(error), "err"); return }
    setTurnos(ts => ts.map(x => x.id === t.id ? data : x)); toast(aviso)
    if (["Rechazado", "Cancelado", "No vino"].includes(data.estado)) setCompras(cs => cs.filter(c => !(c.turno_id === t.id && c.estado === "Pendiente")))
    return data
  }
  const avisar = (t, texto) => t.cliente_tel && window.open(waLink(t.cliente_tel, `Hola ${t.cliente_nombre}! ${texto}\n${enlace(`${t.guardia ? "g" : "t"}=${t.codigo}`)}`), "_blank")
  async function pedir(t) {
    const rep = repuestoTurno(t, stock, reps)
    if (rep.estado !== "comprar" || compraDe(t, compras)) return false
    const { data, error } = await saveCompra({ user_id: uid, turno_id: t.id, descripcion: rep.descripcion, categoria: rep.categoria, modelo: rep.modelo, stock_id: rep.item?.id || null })
    if (error) { toast(error.code === "23505" ? "Esa compra ya estaba cargada" : `El repuesto no se cargó en Compras. ${textoError(error)}`, "err"); return false }
    setCompras(cs => [...cs, data]); return true
  }
  // Al confirmar la seña, si no hay repuesto se suma solo a la lista de compras
  async function confirmar(t) {
    const data = await cambiar(t, { estado: "Confirmado", operario_id: operarioDe(t) || null }, "Turno confirmado: ya lo ve el técnico")
    if (!data) return
    if (t.guardia) return avisar(data, "Verificamos tu pago ✅ La guardia ya está en marcha.")
    avisar(data, `Tu turno está confirmado ✅\n*${fmtTurno(t.inicio)}*\n${t.servicio} · ${t.marca || ""} ${t.modelo}`)
    if (await pedir(data)) toast("No hay repuesto: se agregó a Compras")
  }
  async function rechazar(t) { const motivo = prompt("¿Por qué? El cliente lo va a ver.", "No pudimos verificar la seña. Escribinos."); if (motivo && await cambiar(t, { estado: "Rechazado", motivo }, "Turno rechazado")) avisar(t, motivo) }
  async function comprobante(t) { const { data, error } = await verComprobante(t.comprobante); if (error) return toast("No se pudo abrir el comprobante", "err"); window.open(data.signedUrl, "_blank") }
  async function ponerModelo(t, m) {
    const data = await cambiar(t, { marca: m.marca, modelo: m.modelo }, "Modelo guardado")
    if (data?.estado === "Confirmado" && await pedir(data)) toast("No hay repuesto: se agregó a Compras")
  }
  return { ocupado, operarioDe, elegirTecnico, cambiar, avisar, pedir, confirmar, rechazar, comprobante, ponerModelo }
}
