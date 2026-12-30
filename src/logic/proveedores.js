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
// Un incell es una pantalla LCD que reemplaza a una OLED: se ve distinto y vale mucho menos. Nunca van mezclados
// En las baterías lo que cambia el precio y la garantía es la marca
const VERSIONES = {
  "Cambio de pantalla": { pregunta: "¿Qué pantalla va?", duda: "La lista no aclara si es OLED o incell: preguntale al proveedor", lista: [["OLED", /oled/, "OLED"], ["Incell (LCD)", /incell/, "Incell: es LCD, reemplaza a una OLED"], ["Original", /original|service pack/, "Original o service pack"]] },
  "Batería": { pregunta: "¿Qué marca de batería va?", duda: "La lista no aclara la marca: preguntale al proveedor", lista: [["Ampsentrix", /ampsentrix/, "Ampsentrix"], ["JCID", /jcid/, "JCID (con diagnóstico)"], ["Maximus", /maximus/, "Maximus"], ["Foxconn", /foxconn/, "Foxconn"], ["Service pack", /service pack|original/, "Service pack o calidad original"], ["Premium", /premium/, "Premium"], ["Alternativa", /alternativa/, "Alternativa"]] },
}
export const versionesDe = tipo => VERSIONES[tipo] || null
// El incell se mira antes que nada: «Incell» manda aunque el texto nombre otra cosa
export function versionDe(tipo, calidad) {
  const t = String(calidad || "").toLowerCase(), v = VERSIONES[tipo]
  if (!v || !t) return ""
  if (tipo === "Cambio de pantalla" && /incell/.test(t)) return "Incell (LCD)"
  return v.lista.find(([, patron]) => patron.test(t))?.[0] || ""
}
export function porVersion(tipo, precios) {
  const v = VERSIONES[tipo]
  if (!v) return precios.length ? [{ version: "todo", titulo: "", precios }] : []
  return [...v.lista.map(([version, , titulo]) => ({ version, titulo })), { version: "", titulo: v.duda }].map(g => ({ ...g, precios: precios.filter(x => versionDe(tipo, x.calidad) === g.version) })).filter(g => g.precios.length)
}
// Lo que queda escrito en la orden y en la compra
export const nombreCalidad = calidad => String(calidad || "").replace(/( · )?(a mano|últimas unidades)/g, "").replace(/oled/gi, "OLED").replace(/incell(?! \(LCD\))/gi, "Incell (LCD)").replace(/jcid/gi, "JCID")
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
