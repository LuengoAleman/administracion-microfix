import { compraAbierta } from "./compras.js"
import { ordenUrgente, primeroUrgente } from "./urgencia.js"
import { estaActiva } from "./areas.js"
const digitos = t => String(t || "").replace(/\D/g, "")
const limpiar = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim()

// Un solo casillero para DNI, teléfono o nombre
export function buscarClientes(clientes, texto, max = 6) {
  const t = limpiar(texto), d = digitos(texto)
  if (t.length < 2) return []
  if (d.length >= 3 && d.length >= t.replace(/[\s.\-+()]/g, "").length) return clientes.filter(c => digitos(c.dni).startsWith(d) || digitos(c.telefono).includes(d)).slice(0, max)
  const palabras = t.split(/\s+/)
  return clientes.filter(c => palabras.every(p => limpiar(c.nombre).includes(p))).slice(0, max)
}

// Qué tiene que hacer el técnico ahora con cada orden
export function paso(r, compra, precia) {
  if (r.estado === "Ingresado") return { grupo: "hacer", accion: "Iniciar reparación" }
  if (r.estado === "Diagnosticando" && r.a_cotizar) return precia ? { grupo: "hacer", accion: "Poner precio", nota: "💲 Diagnóstico listo: falta el presupuesto" } : { grupo: "espera", accion: "Ver", nota: "⏳ Falta que le pongan precio" }
  if (r.estado === "Diagnosticando") return { grupo: "hacer", accion: "Cargar diagnóstico" }
  if (r.estado === "Presupuestado") return r.presupuesto_estado === "Rechazado"
    ? { grupo: "hacer", accion: "Armar para devolver", nota: "❌ El cliente no aceptó" }
    : { grupo: "espera", accion: "Ver", nota: "⏳ Esperando que el cliente acepte" }
  if (r.estado === "En reparación") {
    if (compra?.estado === "No se consigue") return { grupo: "hacer", accion: "Resolver", nota: "🚫 El repuesto no se consigue" }
    if (compra) return { grupo: "espera", accion: "Ver", nota: compra.estado === "Pedido" ? "🚚 Repuesto en camino" : "🛒 Falta comprar el repuesto" }
    return { grupo: "hacer", accion: "Terminar reparación", nota: r.stock_id && !r.stock_descontado ? "📦 Pedile el repuesto a recepción" : "" }
  }
  return { grupo: "listo", accion: "Ver" }
}
// Con "todos", el trabajo de todo el taller
export const tareasDe = (reps, operarioId, compras, precia) => reps.filter(r => (operarioId === "todos" || r.operario_id === operarioId) && estaActiva(r) && !r.en_traslado)
  .map(r => ({ r, compra: compras.find(c => c.reparacion_id === r.id && compraAbierta(c)) }))
  .map(x => ({ ...x, ...paso(x.r, x.compra, precia) }))
  .sort((a, b) => primeroUrgente(ordenUrgente, t => t.r)(a, b) || new Date(a.r.area_desde || a.r.created_at) - new Date(b.r.area_desde || b.r.created_at))

// Cada palabra tiene que estar en algún dato de la orden: «s21» encuentra el s21fe y «perez a15» también sirve
export function buscarTareas(tareas, texto) {
  const p = limpiar(texto).split(/\s+/).filter(Boolean)
  return !p.length ? tareas : tareas.filter(({ r }) => { const d = limpiar([r.nro_orden, r.marca, r.modelo, r.cliente_nombre, r.tipo, r.descripcion].join(" ")); return p.every(x => d.includes(x)) })
}
// Repuestos reservados que recepción tiene que darle al técnico
export const paraEntregar = reps => reps.filter(r => r.stock_id && !r.stock_descontado && r.estado === "En reparación")

// Qué trabajos dejan más plata y cuántos días ocupan
export function rentabilidad(reps) {
  const g = {}
  for (const r of reps) {
    if (r.estado !== "Entregado" || !r.precio_total) continue
    const x = g[limpiar(r.tipo)] ||= { tipo: r.tipo.trim(), n: 0, ganancia: 0, dias: 0 }
    x.n++; x.ganancia += r.precio_total - (r.costo_pieza || 0)
    x.dias += Math.max(0, Math.round((new Date(r.fecha_entrega || r.fecha) - new Date(r.fecha)) / 86400000))
  }
  return Object.values(g).map(x => ({ tipo: x.tipo, n: x.n, promedio: Math.round(x.ganancia / x.n), dias: Math.round(x.dias / x.n * 10) / 10 })).sort((a, b) => b.promedio - a.promedio)
}
