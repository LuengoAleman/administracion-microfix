export const EMPTY_REPARACION = {
  nro_orden: "", cliente_nombre: "", cliente_tel: "", cliente_email: "", cliente_dni: "", cliente_id: "",
  marca: "", modelo: "", tipo: "", descripcion: "", estado: "Ingresado", operario_id: "",
  costo_pieza: 0, precio_mo: 0, precio_total: 0, fecha: "", notas: "", area: "", sin_repuesto: false, stock_id: null, imei: "", accesorios: "", estado_equipo: "", recepcion: null, sena: 0, urgente: false, urgente_motivo: "", urgente_hasta: null, recargo: 0,
}

// Sigue al número más alto usado, así borrar una orden no repite números.
export const nextOrderNumber = reps => {
  const max = reps.reduce((m, r) => Math.max(m, Number(/^ORD-(\d+)$/.exec(r.nro_orden || "")?.[1] || 0)), 0)
  return `ORD-${String(max + 1).padStart(4, "0")}`
}

export function updateRepairForm(current, key, value, clients = []) {
  const next = { ...current, [key]: value }
  if (key === "cliente_nombre") {
    const iguales = clients.filter(c => c.nombre?.trim().toLowerCase() === String(value).trim().toLowerCase())
    const found = iguales.length === 1 ? iguales[0] : null
    next.cliente_id = ""
    if (found) {
      next.cliente_tel = found.telefono || ""
      next.cliente_email = found.email || ""
      next.cliente_dni = found.dni || ""
      next.cliente_id = found.id
    }
  }
  if (key === "costo_pieza" || key === "precio_mo") {
    const cp = key === "costo_pieza" ? Number(value) : Number(next.costo_pieza)
    const mo = key === "precio_mo" ? Number(value) : Number(next.precio_mo)
    next.precio_total = cp + mo + (Number(next.recargo) || 0)
  }
  return next
}

export function filterRepairs(reps, status, search) {
  const query = String(search || "").toLowerCase()
  return reps.filter(r => {
    const statusMatch = status === "Todos" || r.estado === status
    const queryMatch = !query || [r.cliente_nombre, r.modelo, r.marca, r.nro_orden, r.tipo].some(x => x?.toLowerCase().includes(query))
    return statusMatch && queryMatch
  })
}
