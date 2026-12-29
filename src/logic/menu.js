import { TABS } from "../config/catalogs.js"
// Todas las pantallas, juntas por tema, para el botón Menú
export const GRUPOS = [
  ["Mostrador y taller", ["ingreso", "tareas", "reps", "agenda", "envios", "guardia"]],
  ["Clientes y plata", ["clients", "caja", "finanzas"]],
  ["Repuestos", ["compras", "stock"]],
  ["Mi negocio", ["dashboard", "ops", "equipo", "empresa", "config", "versiones"]],
  ["Ayuda y cuenta", ["guia", "ayuda", "cuenta"]],
]
// Lo más usado primero: es lo que queda a la vista cuando no entra todo
export const ORDEN = ["ingreso", "tareas", "reps", "agenda", "caja", "compras", "clients", "dashboard", "envios", "guardia", "stock", "finanzas", "guia", "ayuda", "config", "equipo", "ops", "empresa", "versiones", "cuenta"]
const CORTO = { ingreso: "Ingresar", tareas: "Tareas", clients: "Clientes", guardia: "Guardia", config: "Precios" }
export const nombreCorto = t => CORTO[t.id] || t.label
export const enOrden = tabs => [...tabs].sort((a, b) => ORDEN.indexOf(a.id) - ORDEN.indexOf(b.id))
export const porGrupos = tabs => GRUPOS.map(([titulo, ids]) => [titulo, ids.map(id => tabs.find(t => t.id === id)).filter(Boolean)]).filter(g => g[1].length)
// En el teléfono: la pantalla con la que arranca cada persona y las más usadas de su rol
export function abajo(tabs, inicio, cuantas = 4) {
  const l = enOrden(tabs), i = l.findIndex(t => t.id === inicio)
  return (i > 0 ? [l[i], ...l.filter((_, n) => n !== i)] : l).slice(0, cuantas)
}
export const tituloDe = id => TABS.find(t => t.id === id)?.label || ""
