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
      const exacto = [m.nombre, m.nombre.replace(/^galaxy /, ""), completo, corto, limpiar(`${m.marca} ${corto}`)].includes(q) ? 40 : 0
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

// Busca modelos de la lista dentro de lo que encontró Google (títulos y etiquetas) y del texto leído en la foto.
// Un código impreso define el modelo; un nombre repetido en varias páginas pesa más
const FAMILIA = { iphone: "Apple", ipad: "Apple", galaxy: "Samsung", moto: "Motorola", redmi: "Xiaomi", poco: "Xiaomi", pixel: "Google" }
const corto = m => m.nombre.replace(/^galaxy /, "").replace(/ [45]g$/, "")
export function modelosEnPistas(lista, { pistas = [], texto = "" }, max = 4) {
  const plano = t => ` ${limpiar(t).replace(/[^a-z0-9+]+/g, " ").trim()} `
  const impreso = plano(texto).trim().split(" ")
  const porCodigo = lista.filter(m => limpiar(m.codigos).split(/[\s,]+/).some(c => { const k = c.replace(/[^a-z0-9]/g, ""); return k.length >= 5 && /\d/.test(k) && impreso.some(p => p === k || p === k.replace(/^sm/, "") && p.length >= 5) || impreso.join("").includes(k) && k.length >= 6 }))
  if (porCodigo.length) return porCodigo.slice(0, max).map(m => ({ marca: m.marca, modelo: m.modelo, coincidencia: porCodigo.length === 1 ? 95 : 60, motivo: "El código impreso coincide" }))
  const puntos = new Map()
  pistas.forEach(({ texto: t, peso }) => {
    const p = plano(t)
    const marcas = new Set([...lista.reduce((x, m) => x.add(m.marca), new Set())].filter(m => p.includes(plano(m))))
    for (const [palabra, marca] of Object.entries(FAMILIA)) if (p.includes(` ${palabra} `)) marcas.add(marca)
    // Sin marca no alcanza: «12» o «S21» solos los usan varias
    const dentro = lista.filter(m => marcas.has(m.marca) && /\d/.test(m.nombre) && [m.nombre, m.nombre.replace(/^galaxy /, "")].map(n => plano(n.replace(/ [45]g$/, ""))).some(n => p.includes(n)))
    // «iPhone 13 Pro Max» también contiene «iPhone 13»: vale el nombre más largo
    dentro.filter(m => !dentro.some(o => o !== m && o.marca === m.marca && plano(corto(o)).length > plano(corto(m)).length && plano(corto(o)).includes(plano(corto(m))))).forEach(m => puntos.set(m, (puntos.get(m) || 0) + peso))
  })
  const orden = [...puntos].sort((a, b) => b[1] - a[1]), total = orden.reduce((s, [, p]) => s + p, 0)
  return orden.slice(0, max).map(([m, p]) => ({ marca: m.marca, modelo: m.modelo, coincidencia: Math.min(total < 3 ? 50 : 85, Math.round(p / total * 100)), motivo: "Aparece en fotos parecidas de Google" }))
}
