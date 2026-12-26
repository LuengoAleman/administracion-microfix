const limpiar = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
export const aplanar = datos => Object.entries(datos).flatMap(([marca, ms]) => ms.map(([modelo, codigos]) => ({ marca, modelo, codigos, clave: limpiar(`${marca} ${modelo} ${codigos}`), nombre: limpiar(modelo) })))
// Marcas más comunes en el taller: ante igual coincidencia, van primero.
const PESO = { Samsung: 5, Motorola: 5, Apple: 5, Xiaomi: 4, TCL: 2, ZTE: 1, LG: 1, Huawei: 1 }
export function buscarModelos(lista, texto, max = 12) {
  const palabras = limpiar(texto).split(/[\s,]+/).filter(Boolean)
  if (!palabras.length) return []
  const q = palabras.join(" ")
  return lista.filter(m => palabras.every(p => m.clave.includes(p)))
    .map(m => {
      const completo = limpiar(`${m.marca} ${m.modelo}`)
      const corto = m.nombre.replace(/^galaxy /, "").replace(/ [45]g$/, "")
      const exacto = [m.nombre, completo, corto, limpiar(`${m.marca} ${corto}`)].includes(q) ? 40 : 0
      const partes = m.clave.split(/[\s]+/)
      const enteras = palabras.filter(p => partes.includes(p)).length * 8
      return { m, p: exacto + enteras + (m.nombre.startsWith(palabras[0]) ? 4 : 0) + (PESO[m.marca] || 0) * 2 - m.modelo.length / 12 }
    })
    .sort((a, b) => b.p - a.p).slice(0, max).map(x => x.m)
}
// Los que se confunden fácil: A54 y A54 5G, iPhone 13 y 13 Pro. Si no hay otro, devuelve vacío.
const base = m => m.nombre.split(/[\s/]+/).find(p => /\d/.test(p) && !/^[45]g$/.test(p))
export function semejantes(lista, marca, modelo, max = 6) {
  const elegido = lista.find(m => m.marca === marca && m.modelo === modelo), b = elegido && base(elegido)
  const familia = m => m.nombre.split(/\s+/)[0]
  return b ? lista.filter(m => m !== elegido && m.marca === marca && base(m) === b && familia(m) === familia(elegido)).slice(0, max) : []
}
export const mismoModelo = (a, b) => limpiar(a).replace(/^(galaxy|samsung|motorola|apple|xiaomi)\s+/, "") === limpiar(b).replace(/^(galaxy|samsung|motorola|apple|xiaomi)\s+/, "")
