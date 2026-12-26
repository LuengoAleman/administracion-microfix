import { MARCAS } from "../config/catalogs.js"
import { estaActiva, reglaTipo } from "./areas.js"
const limpiar = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\+/g, " plus ")
const IGNORAR = new Set([...MARCAS.map(limpiar), "galaxy", "moto"])
const palabras = t => limpiar(t).split(/[^a-z0-9]+/).filter(p => p && !IGNORAR.has(p))
// Palabras que distinguen un modelo de otro: "iPhone 13" no es "iPhone 13 Pro".
const VARIANTES = new Set(["pro", "max", "plus", "mini", "ultra", "lite", "fe", "se", "note", "power", "play", "prime", "edge", "fusion", "neo", "s", "e"])

export function esCompatible(item, modelo) {
  const m = palabras(modelo)
  if (!m.length) return false
  if (item.modelos?.trim()) return item.modelos.split(/[,;\n]/).some(x => palabras(x).join(" ") === m.join(" "))
  const n = palabras(item.nombre)
  return m.every(p => n.includes(p)) && !n.some(p => VARIANTES.has(p) && !m.includes(p))
}
export const reservados = (reps, stockId, exceptoId) =>
  reps.filter(r => r.stock_id === stockId && !r.stock_descontado && estaActiva(r) && r.id !== exceptoId).length

// estado: "no_lleva" | "faltan_datos" | "hay" | "ultima" | "comprar"
export function consultarRepuesto({ tipo, marca, modelo, id, sin_repuesto, stock_id }, stock, reps) {
  const regla = reglaTipo(tipo)
  if (sin_repuesto || !regla?.categoria) return { estado: "no_lleva" }
  if (!modelo?.trim()) return { estado: "faltan_datos" }
  const pedido = { descripcion: [regla.pieza, marca, modelo].filter(Boolean).join(" "), categoria: regla.categoria, modelo: modelo.trim() }
  const opciones = stock.filter(s => s.categoria === regla.categoria && esCompatible(s, modelo))
    .map(item => ({ item, libres: (item.cantidad || 0) - reservados(reps, item.id, id) }))
  const conStock = opciones.filter(o => o.libres > 0)
  const total = conStock.reduce((a, o) => a + o.libres, 0)
  const elegido = conStock.find(o => o.item.id === stock_id) || conStock.sort((a, b) => b.libres - a.libres)[0]
  if (!elegido) return { estado: "comprar", ...pedido, item: opciones[0]?.item }
  return { estado: total === 1 ? "ultima" : "hay", ...pedido, item: elegido.item, libres: total }
}
