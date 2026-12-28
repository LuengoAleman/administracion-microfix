import { contactoDe, fiscalDe, redesDe } from "../logic/empresa.js"
import { fmtDate, fmtMoney, linkOrden } from "./formatters.js"
export const datosOrden = r => [
  ["Cliente", r.cliente_nombre], ["DNI", r.cliente_dni], ["Teléfono", r.cliente_tel],
  ["Equipo", [r.marca, r.modelo].filter(Boolean).join(" ")], ["IMEI", r.imei], ["Falla", r.tipo], ["Detalle", r.descripcion], ["Deja", r.accesorios], ["Cómo llegó", r.estado_equipo], ["Daños al ingresar", r.danos],
  ["Total", r.precio_total ? fmtMoney(r.precio_total) : "A presupuestar"], ["A cuenta", r.sena ? fmtMoney(r.sena) : ""], ["Saldo", r.sena && r.precio_total ? fmtMoney(r.precio_total - r.sena) : ""],
].filter(([, v]) => v)
export const condicionesDe = (r, negocio) => [r.condiciones && `Sobre ${r.tipo.toLowerCase()}:\n${r.condiciones}`, negocio.condiciones].filter(Boolean).join("\n\n")
export const qr = async (texto, width = 300) => (await import("qrcode")).default.toDataURL(texto, { width, margin: 1, errorCorrectionLevel: "M" })

// PDF para mandar por WhatsApp o archivar
export async function pdfOrden(r, negocio) {
  const { jsPDF } = await import("jspdf")
  const d = new jsPDF({ unit: "mm", format: "a5" }), W = 148, m = 12
  // Con logo, el encabezado va en blanco para que se vea cualquier color
  const conLogo = !!negocio.logo
  if (conLogo) {
    const p = d.getImageProperties(negocio.logo), k = Math.min(44 / p.width, 17 / p.height), w = p.width * k, h = p.height * k
    d.addImage(negocio.logo, p.fileType, m, 4 + (17 - h) / 2, w, h)
    d.setFillColor(0, 200, 160).rect(0, 25, W, 1, "F")
    d.setTextColor(20).setFont("helvetica", "bold").setFontSize(11).text(d.splitTextToSize(negocio.nombre || "", W - 2 * m - w - 4 - 34).slice(0, 1), m + w + 4, 9)
    // Achica la letra hasta que entren dirección, WhatsApp y horario completos
    let letra = 8, datos
    do { letra -= .5; d.setFont("helvetica", "normal").setFontSize(letra); datos = contactoDe(negocio).flatMap(t => d.splitTextToSize(t, W - 2 * m - w - 4 - 34)) } while (datos.length > 4 && letra > 5)
    d.text(datos, m + w + 4, 13)
  } else {
    d.setFillColor(11, 14, 20).rect(0, 0, W, 26, "F")
    d.setTextColor(0, 229, 180).setFont("helvetica", "bold").setFontSize(18).text(negocio.nombre || "Microfix", m, 12)
    d.setTextColor(255).setFont("helvetica", "normal").setFontSize(8).text(contactoDe(negocio).join("  ·  "), m, 18, { maxWidth: 85 })
  }
  d.setFont("helvetica", "bold").setFontSize(14).text(r.nro_orden, W - m, 12, { align: "right" })
  d.setFont("helvetica", "normal").setFontSize(9).text(fmtDate(r.fecha), W - m, 19, { align: "right" })
  d.setTextColor(20).setFont("helvetica", "bold").setFontSize(12).text("Orden de servicio técnico", m, 36)
  let y = 45
  d.setFontSize(10)
  for (const [k, v] of datosOrden(r)) {
    const lineas = d.splitTextToSize(String(v), 88)
    d.setFont("helvetica", "bold").text(k === "Daños al ingresar" ? "Daños" : k, m, y); d.setFont("helvetica", "normal").text(lineas, m + 26, y)
    y += lineas.length * 4.6 + 2
  }
  y = Math.max(y + 3, 110)
  if (y > 160) { d.addPage(); y = 16 }
  d.addImage(await qr(linkOrden(r)), "PNG", m, y, 34, 34)
  d.setFont("helvetica", "bold").text("Seguí tu reparación", m + 40, y + 8)
  d.setFont("helvetica", "normal").setFontSize(9).text(d.splitTextToSize("Escaneá el código para ver el estado y aceptar el presupuesto.", 80), m + 40, y + 14)
  d.setTextColor(0, 110, 90).textWithLink("Abrir desde el celular", m + 40, y + 26, { url: linkOrden(r) })
  const condiciones = condicionesDe(r, negocio)
  y += 42; d.setTextColor(70).setFontSize(7.5)
  if (condiciones) {
    for (const l of d.splitTextToSize(condiciones, W - 2 * m)) { if (y > 202) { d.addPage(); y = 16 } d.text(l, m, y); y += 3.4 }
  }
  // Redes y datos de facturación, al pie de la última hoja
  const pie = [redesDe(negocio), fiscalDe(negocio)].filter(l => l.length).flatMap(l => d.splitTextToSize(l.join("  ·  "), W - 2 * m))
  if (pie.length) {
    if (y > 200 - pie.length * 3.4) { d.addPage() }
    const alto = 206 - pie.length * 3.4
    d.setDrawColor(200).line(m, alto - 4, W - m, alto - 4).setFont("helvetica", "normal").setTextColor(70).text(pie, m, alto)
  }
  return new File([d.output("blob")], `${r.nro_orden}.pdf`, { type: "application/pdf" })
}
