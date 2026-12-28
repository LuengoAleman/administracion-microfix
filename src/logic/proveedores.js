// Link que abre la web del proveedor con el repuesto ya buscado
const PRUEBA = /iphone(\+|%20|-|_)?12/i
// El gerente busca "iphone 12" en la web del proveedor y pega la dirección: donde decía iphone 12 va a ir el repuesto
export function plantillaBusqueda(url) {
  const v = String(url || "").trim()
  if (!v) return { buscar: null }
  if (/\{repuesto[-+_]?\}/.test(v)) return { buscar: v }
  let u; try { u = new URL(v) } catch { return { error: "Pegá la dirección completa, con https://" } }
  if (u.protocol !== "https:") return { error: "La dirección tiene que empezar con https://" }
  const m = PRUEBA.exec(u.href)
  if (!m) return { error: "En esa dirección no aparece «iphone 12». Buscá justo eso en la web del proveedor y copiá la dirección" }
  const sep = m[1] === "-" || m[1] === "+" || m[1] === "_" ? m[1] : ""
  return { buscar: u.href.replace(new RegExp(PRUEBA, "gi"), `{repuesto${sep}}`) }
}
export function linkRepuesto(p, texto) {
  const t = String(texto || "").trim()
  if (p.buscar) return p.buscar.replace(/\{repuesto([-+_])?\}/g, (_, s) => t.split(/\s+/).map(encodeURIComponent).join(s || "%20"))
  return p.web || ""
}
export const textoPedido = (c, proveedor, taller) => `Hola ${proveedor}! Te escribo de ${taller || "un servicio técnico"}.\n¿Tenés este repuesto?\n\n• ${c.cantidad > 1 ? `${c.cantidad} × ` : ""}${c.descripcion}\n\n¿Qué precio tiene, qué calidad es y para cuándo lo podés mandar?`
// Primero los que trabajan esa categoría; los que no cargaron ninguna sirven para todo
export function proveedoresPara(lista, categoria) {
  const activos = lista.filter(p => p.activo), va = p => p.categorias?.includes(categoria) ? 0 : !p.categorias?.length ? 1 : 2
  return activos.sort((a, b) => va(a) - va(b) || a.nombre.localeCompare(b.nombre)).map(p => ({ ...p, coincide: va(p) < 2 }))
}
export const telefonoLimpio = t => String(t || "").replace(/\D/g, "").replace(/^(549|54|0)/, "")
// Cuándo volver a intentar. Los días van a las 10, para que no suene de noche
export function cuandoRecordar(id, ahora = new Date()) {
  if (id === "3h") return new Date(ahora.getTime() + 3 * 3600000).toISOString()
  const dias = { "1d": 1, "3d": 3, "7d": 7 }[id], dia = new Date(ahora.getTime() + dias * 86400000).toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" })
  return new Date(`${dia}T10:00:00-03:00`).toISOString()
}
