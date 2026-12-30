import { MARCAS } from "../config/catalogs.js"
import { enTrabajo, reglaTipo } from "./areas.js"
const limpiar = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\+/g, " plus ")
const IGNORAR = new Set([...MARCAS.map(limpiar), "galaxy", "moto"])
const palabras = t => limpiar(t).split(/[^a-z0-9]+/).filter(p => p && !IGNORAR.has(p))
// Palabras que distinguen un modelo de otro: "iPhone 13" no es "iPhone 13 Pro".
const VARIANTES = new Set(["pro", "max", "plus", "mini", "ultra", "lite", "fe", "se", "note", "power", "play", "prime", "edge", "fusion", "neo", "s", "e"])

// "A54" sirve para "A54 5G"; en cambio "A13 4G" no sirve para "A13 5G".
const RED = new Set(["4g", "5g", "lte"])
const separar = t => { const p = palabras(t); return { base: p.filter(x => !RED.has(x)), red: p.find(x => RED.has(x))?.replace("lte", "4g") } }
export function esCompatible(item, modelo) {
  const m = separar(modelo)
  if (!m.base.length) return false
  const mismaRed = x => !x.red || !m.red || x.red === m.red
  if (item.modelos?.trim()) return item.modelos.split(/[,;\n]/).map(separar).some(x => x.base.join(" ") === m.base.join(" ") && mismaRed(x))
  const n = separar(item.nombre)
  return m.base.every(p => n.base.includes(p)) && !n.base.some(p => VARIANTES.has(p) && !m.base.includes(p)) && mismaRed(n)
}
export const reservados = (reps, stockId, exceptoId, total = 0) => {
  const lista = reps.filter(r => r.stock_id === stockId && !r.stock_descontado && enTrabajo(r))
  // Si la base informa más reservas que las que la persona ve, valen las de la base
  return Math.max(lista.length, total) - (lista.some(r => r.id === exceptoId) ? 1 : 0)
}

// estado: "no_lleva" | "faltan_datos" | "hay" | "ultima" | "comprar"
export function consultarRepuesto({ tipo, marca, modelo, id, sin_repuesto, stock_id, turno_id }, stock, reps) {
  const regla = reglaTipo(tipo)
  if (sin_repuesto || !regla?.categoria) return { estado: "no_lleva" }
  if (!modelo?.trim()) return { estado: "faltan_datos" }
  const pedido = { descripcion: [regla.pieza, marca, modelo].filter(Boolean).join(" "), categoria: regla.categoria, modelo: modelo.trim() }
  const opciones = stock.filter(s => s.categoria === regla.categoria && esCompatible(s, modelo) && (!regla.nombre || regla.nombre.test(limpiar(s.nombre))))
    .map(item => ({ item, libres: (item.cantidad || 0) - reservados(reps, item.id, id, item.reservado_total) - (item.turnos || []).filter(t => t !== turno_id).length }))
  const conStock = opciones.filter(o => o.libres > 0)
  const total = conStock.reduce((a, o) => a + o.libres, 0)
  const elegido = conStock.find(o => o.item.id === stock_id) || conStock.sort((a, b) => b.libres - a.libres)[0]
  if (!elegido) return { estado: "comprar", ...pedido, item: opciones[0]?.item }
  return { estado: total === 1 ? "ultima" : "hay", ...pedido, item: elegido.item, libres: total }
}
