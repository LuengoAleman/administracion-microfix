import { contactoDe, fiscalDe, redesDe } from "../logic/empresa.js"
import { coloresDe, legible } from "../logic/tema.js"
import { CARA, textoMarca } from "../logic/marcas.js"
import { sinReparar, textoAcceso, textoPrueba } from "../logic/recepcion.js"
import { fmtDate, fmtMoney, linkOrden } from "./formatters.js"
export const datosOrden = r => [
  ["Cliente", r.cliente_nombre], ["DNI", r.cliente_dni], ["Teléfono", r.cliente_tel],
  ["Equipo", [r.marca, r.modelo].filter(Boolean).join(" ")], ["IMEI", r.imei], ["Falla", r.tipo], ["Detalle", r.descripcion], ["Se lleva", r.recepcion?.entregado], ["Queda acá", r.accesorios || (r.recepcion?.devuelto ? "Solo el equipo" : "")], ["Cómo llegó", r.estado_equipo], ["Prueba al recibirlo", textoPrueba(r.recepcion)], ["Acceso", textoAcceso(r.recepcion)], ["Sin reparar", r.recepcion && sinReparar(r.estado_equipo, r.tipo).join(", ")], ["Daños al ingresar", r.danos],
  ["Total", r.precio_total ? fmtMoney(r.precio_total) : "A presupuestar"], ["A cuenta", r.sena ? fmtMoney(r.sena) : ""], ["Saldo", r.sena && r.precio_total ? fmtMoney(r.precio_total - r.sena) : ""],
].filter(([, v]) => v)
export const condicionesDe = (r, negocio) => [r.condiciones && `Sobre ${r.tipo.toLowerCase()}:\n${r.condiciones}`, negocio.condiciones].filter(Boolean).join("\n\n")
export const qr = async (texto, width = 300) => (await import("qrcode")).default.toDataURL(texto, { width, margin: 1, errorCorrectionLevel: "M" })

// PDF para mandar por WhatsApp o archivar. Lleva los colores del taller y las fotos de cómo llegó el equipo
export async function pdfOrden(r, negocio, fotos = []) {
  const { jsPDF } = await import("jspdf")
  const d = new jsPDF({ unit: "mm", format: "a4" }), W = 210, H = 297, m = 14, A = W - 2 * m, c = coloresDe(negocio.tema), marca = legible(c.principal, c.tinta)
  const letra = (tam, color = "#1c1c1c", negrita = false) => d.setFont("helvetica", negrita ? "bold" : "normal").setFontSize(tam).setTextColor(color)
  const partir = (t, ancho) => d.splitTextToSize(String(t), ancho)
  let y = 46
  const lugar = alto => { if (y + alto > H - 24) { d.addPage(); y = 18 } }
  const titulo = t => { lugar(24); d.setFillColor(c.principal).rect(m, y - 3.6, 1.6, 4.8, "F"); letra(12, "#1c1c1c", true); d.text(t, m + 4, y); y += 6 }

  // Encabezado
  d.setFillColor(c.tinta).rect(0, 0, W, 34, "F"); d.setFillColor(c.principal).rect(0, 34, W, 1.6, "F")
  let x = m
  if (negocio.logo) {
    const p = d.getImageProperties(negocio.logo), k = Math.min(44 / p.width, 18 / p.height), w = p.width * k, h = p.height * k
    d.setFillColor("#ffffff").roundedRect(m, 6, w + 4, 22, 2, 2, "F"); d.addImage(negocio.logo, p.fileType, m + 2, 6 + (22 - h) / 2, w, h); x = m + w + 9
  }
  const ancho = W - m - 50 - x
  letra(negocio.logo ? 14 : 20, marca, true); d.text(partir(negocio.nombre || "Microfix", ancho)[0], x, 13)
  let tam = 9, contacto
  do { tam -= .5; letra(tam, "#ffffff"); contacto = contactoDe(negocio).flatMap(t => partir(t, ancho)) } while (contacto.length > 4 && tam > 6)
  d.text(contacto, x, 19, { lineHeightFactor: 1.3 })
  letra(9, "#ffffff"); d.text("Orden de servicio", W - m, 11, { align: "right" })
  letra(20, marca, true); d.text(r.nro_orden, W - m, 20, { align: "right" }); letra(9, "#ffffff"); d.text(fmtDate(r.fecha), W - m, 27, { align: "right" })

  // Cliente y equipo, lado a lado
  const campos = Object.fromEntries(datosOrden(r)), col = (A - 6) / 2
  const filas = ks => ks.filter(k => campos[k]).map(k => [k, partir(campos[k], col - 30)])
  const cajas = [["Cliente", filas(["Cliente", "DNI", "Teléfono"])], ["Equipo", filas(["Equipo", "IMEI", "Se lleva", "Queda acá"])]]
  const medir = () => { letra(10) ; return Math.max(...cajas.map(([, f]) => f.reduce((a, [, l]) => a + l.length * 4.6 + 1.6, 0))) + 13 }
  const alto = medir()
  cajas.forEach(([t, f], i) => {
    const X = m + i * (col + 6); let Y = y + 3
    d.setFillColor("#f4f4f4").roundedRect(X, y - 4, col, alto, 2, 2, "F"); letra(11, c.sobreBlanco, true); d.text(t, X + 4, Y); Y += 6.5
    for (const [k, l] of f) { letra(10, "#5a5a5a"); d.text(k === t ? (t === "Cliente" ? "Nombre" : "Modelo") : k, X + 4, Y); letra(10, "#1c1c1c", true); d.text(l, X + 26, Y); Y += l.length * 4.6 + 1.6 }
  })
  y += alto + 5

  titulo("Qué hay que reparar"); letra(11, "#1c1c1c", true); d.text(partir(r.tipo || "A diagnosticar", A), m, y); y += 5
  if (r.descripcion) { letra(10, "#3c3c3c"); const l = partir(r.descripcion, A); d.text(l, m, y); y += l.length * 4.6 }
  if (campos["Sin reparar"]) { letra(10, "#3c3c3c"); const l = partir(`Anotado, sin pedido de reparación: ${campos["Sin reparar"]}`, A); d.text(l, m, y); y += l.length * 4.6 }
  y += 6

  // Cómo llegó: lo anotado y las fotos con los daños numerados
  if (r.estado_equipo || r.danos || fotos.length || campos["Prueba al recibirlo"] || campos.Acceso) {
    titulo("Cómo recibimos tu equipo")
    if (r.estado_equipo || (!fotos.length && r.danos)) { letra(10, "#1c1c1c"); const l = partir(r.estado_equipo || r.danos, A); d.text(l, m, y); y += l.length * 4.6 + 2 }
    if (campos.Acceso) { letra(10, "#3c3c3c"); const l = partir(`Acceso: ${campos.Acceso}`, A); lugar(l.length * 4.6 + 2); d.text(l, m, y); y += l.length * 4.6 + 2 }
    if (campos["Prueba al recibirlo"]) { letra(10, "#3c3c3c"); const l = partir(`Prueba: ${campos["Prueba al recibirlo"]}`, A); d.text(l, m, y); y += l.length * 4.6 + 2 }
    for (let i = 0; i < fotos.length; i += 2) {
      const par = fotos.slice(i, i + 2), celda = (A - 6) / 2, tope = 74
      const medidas = par.map(f => { const k = Math.min(celda / f.w, tope / f.h); return { f, w: f.w * k, h: f.h * k } })
      letra(9); const notas = par.map(f => f.marcas.flatMap((x, n) => partir(`${n + 1}. ${textoMarca(x)}`, celda))), fila = Math.max(...medidas.map(x => x.h)), abajo = Math.max(...notas.map(n => n.length)) * 4
      lugar(fila + 8 + abajo)
      medidas.forEach(({ f, w, h }, j) => {
        const X = m + j * (celda + 6)
        d.setFillColor("#f4f4f4").rect(X, y, celda, fila, "F"); d.addImage(f.datos, "JPEG", X + (celda - w) / 2, y + (fila - h) / 2, w, h)
        letra(9, "#1c1c1c", true); d.text(CARA[f.cara] || "Ingreso", X, y + fila + 4.4)
        letra(9, "#3c3c3c"); if (notas[j].length) d.text(notas[j], X, y + fila + 8.6)
      })
      y += fila + 8 + abajo + 4
    }
    y += 3
  }

  // Importes y seguimiento
  lugar(44)
  const X2 = m + col + 6
  d.setDrawColor(c.principal).setLineWidth(.5).roundedRect(m, y - 2, col, 38, 2, 2, "S").setLineWidth(.2)
  letra(11, c.sobreBlanco, true); d.text("Importe", m + 4, y + 5)
  if (r.precio_total) {
    const plata = [["Total", fmtMoney(r.precio_total)], ...(r.sena ? [["A cuenta", fmtMoney(r.sena)], ["Saldo", fmtMoney(r.precio_total - r.sena)]] : [])]
    plata.forEach(([k, v], i) => { const fin = i === plata.length - 1, Y = y + 13 + i * 8; letra(10, "#5a5a5a"); d.text(k, m + 4, Y); letra(fin ? 15 : 11, "#1c1c1c", true); d.text(v, m + col - 4, Y, { align: "right" }) })
  } else { letra(14, "#1c1c1c", true); d.text("A presupuestar", m + 4, y + 15); letra(9, "#3c3c3c"); d.text(partir(`Te avisamos antes de avanzar.${r.sena ? ` Dejaste ${fmtMoney(r.sena)} a cuenta.` : ""}`, col - 8), m + 4, y + 22) }
  d.addImage(await qr(linkOrden(r)), "PNG", X2, y - 2, 38, 38)
  letra(11, "#1c1c1c", true); d.text("Seguí tu reparación", X2 + 42, y + 5)
  letra(9, "#3c3c3c"); d.text(partir("Escaneá el código para ver el estado y aceptar el presupuesto.", col - 44), X2 + 42, y + 11)
  letra(10, c.sobreBlanco, true); d.textWithLink("Abrir mi orden", X2 + 42, y + 29, { url: linkOrden(r) })
  y += 46

  const condiciones = condicionesDe(r, negocio)
  if (condiciones) { titulo("Condiciones"); letra(8.5, "#4a4a4a"); for (const l of partir(condiciones, A)) { lugar(4); letra(8.5, "#4a4a4a"); d.text(l, m, y); y += 3.9 } }

  // Pie de cada hoja: redes, datos de facturación y número de página
  const pie = [redesDe(negocio), fiscalDe(negocio)].filter(l => l.length).flatMap(l => partir(l.join("  ·  "), A - 24)).slice(0, 3), hojas = d.getNumberOfPages()
  for (let i = 1; i <= hojas; i++) {
    d.setPage(i).setDrawColor(c.principal).line(m, H - 18, W - m, H - 18); letra(8, "#4a4a4a"); if (pie.length) d.text(pie, m, H - 13.5)
    if (hojas > 1) d.text(`${i} de ${hojas}`, W - m, H - 13.5, { align: "right" })
  }
  return new File([d.output("blob")], `${r.nro_orden}.pdf`, { type: "application/pdf" })
}
