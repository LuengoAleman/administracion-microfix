import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { leerNegocio, NEGOCIO_BASE } from "../../services/negocioService.js"
import { C, cardStyle, ghostButtonStyle, primaryButtonStyle } from "../../styles/theme.js"
import { datosOrden, pdfOrden, qr } from "../../utils/comprobante.js"
import { fmtDate, linkOrden, waLink } from "../../utils/formatters.js"

function Hoja({ r, negocio, img, termica, copia }) {
  const linea = { borderTop: "1px dashed #000", margin: "6px 0" }
  return <div style={{ color: "#000", background: "#fff", fontFamily: "Arial,sans-serif", fontSize: termica ? 11 : 13, lineHeight: 1.35, overflowWrap: "anywhere" }}>
    <div style={{ textAlign: termica ? "center" : "left", display: termica ? "block" : "flex", justifyContent: "space-between" }}>
      <div><div style={{ fontSize: termica ? 18 : 22, fontWeight: 900 }}>{negocio.nombre}</div><div>{[negocio.direccion, negocio.telefono, negocio.horario].filter(Boolean).join(" · ")}</div></div>
      <div style={{ textAlign: termica ? "center" : "right" }}><div style={{ fontSize: termica ? 20 : 22, fontWeight: 900 }}>{r.nro_orden}</div><div>{fmtDate(r.fecha)}{copia && ` · ${copia}`}</div></div>
    </div>
    <div style={linea} />
    <div style={{ display: termica ? "block" : "flex", gap: 20 }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "inherit" }}><tbody>{datosOrden(r).map(([k, v]) => <tr key={k}><td style={{ fontWeight: 700, verticalAlign: "top", paddingRight: 6, whiteSpace: "nowrap" }}>{k}</td><td>{v}</td></tr>)}</tbody></table>
      {img && <div style={{ textAlign: "center", flexShrink: 0 }}><img src={img} alt="Código QR" style={{ width: termica ? "32mm" : "34mm", margin: "4px auto", display: "block" }} />Escaneá para ver<br />tu reparación</div>}
    </div>
    {negocio.condiciones && <><div style={linea} /><div style={{ fontSize: termica ? 9 : 10, whiteSpace: "pre-wrap" }}>{negocio.condiciones}</div></>}
    <div style={{ marginTop: termica ? 26 : 34, borderTop: "1px solid #000", paddingTop: 2, textAlign: "center", width: termica ? "100%" : 220 }}>Firma del cliente</div>
  </div>
}

export function OrdenServicio({ r, toast, onCerrar, children }) {
  const [negocio, setNegocio] = useState(NEGOCIO_BASE)
  const [img, setImg] = useState("")
  const [imprimir, setImprimir] = useState(null)
  const [qrGrande, setQrGrande] = useState(false)
  useEffect(() => { leerNegocio().then(({ data }) => data && setNegocio(data)) }, [])
  useEffect(() => { qr(linkOrden(r), 480).then(setImg) }, [r.codigo])
  useEffect(() => {
    if (!imprimir) return
    const fin = () => setImprimir(null)
    window.addEventListener("afterprint", fin)
    const t = setTimeout(() => window.print(), 150)
    return () => { clearTimeout(t); window.removeEventListener("afterprint", fin) }
  }, [imprimir])
  const mensaje = `Hola ${r.cliente_nombre}! Recibimos tu ${r.marca} ${r.modelo}.\nOrden: ${r.nro_orden}\nSeguí tu reparación acá: ${linkOrden(r)}`
  async function pdf(compartir) {
    try {
      const archivo = await pdfOrden(r, negocio)
      if (compartir && navigator.canShare?.({ files: [archivo] })) return await navigator.share({ files: [archivo], text: mensaje })
      const a = document.createElement("a"); a.href = URL.createObjectURL(archivo); a.download = archivo.name; a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      toast("PDF descargado")
    } catch (e) { if (e.name !== "AbortError") toast("No se pudo armar el PDF", "err") }
  }
  const ancho = negocio.ancho_termica
  const boton = { ...ghostButtonStyle, color: C.text, padding: "12px 14px" }
  return <div style={{ ...cardStyle, borderColor: C.accent }}>
    <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "center" }}>
      <div style={{ flex: 1, minWidth: 220 }}>
        <div style={{ fontSize: 13, color: C.accent, fontWeight: 700 }}>Orden de servicio</div>
        <div style={{ fontSize: 30, fontWeight: 900 }}>{r.nro_orden}</div>
        <div>{r.cliente_nombre} · {r.marca} {r.modelo}</div>{children}
      </div>
      {img && <button type="button" onClick={() => setQrGrande(true)} aria-label="Agrandar código QR" style={{ background: "#fff", border: "none", borderRadius: 10, padding: 8, cursor: "pointer" }}><img src={img} alt="Código QR para el cliente" style={{ width: 130, display: "block" }} /></button>}
    </div>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
      <button style={boton} onClick={() => setImprimir("termica")}>🧾 Ticket {ancho} mm</button>
      <button style={boton} onClick={() => setImprimir("a4")}>🖨️ Hoja A4</button>
      <button style={boton} onClick={() => setQrGrande(true)}>🔳 QR en pantalla</button>
      <button style={boton} onClick={() => pdf(true)}>📄 PDF</button>
      {r.cliente_tel && <button style={{ ...boton, color: "#25d366", borderColor: "#25d366" }} onClick={() => window.open(waLink(r.cliente_tel, mensaje), "_blank")}>📲 WhatsApp</button>}
      {onCerrar && <button style={{ ...primaryButtonStyle, marginLeft: "auto" }} onClick={onCerrar}>Listo</button>}
    </div>
    {qrGrande && <div role="dialog" aria-label="Código QR" onClick={() => setQrGrande(false)} style={{ position: "fixed", inset: 0, background: "#fff", color: "#000", zIndex: 300, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
      <div style={{ fontSize: 26, fontWeight: 900 }}>{r.nro_orden}</div><img src={img} alt="Código QR grande" style={{ width: "min(80vw,60vh)" }} /><div style={{ fontSize: 18 }}>Escaneá con tu celular para seguir la reparación</div><div style={{ color: "#666", marginTop: 10 }}>Tocá para cerrar</div>
    </div>}
    {imprimir && createPortal(<div id="impresion">
      <style>{`@media screen{#impresion{display:none}}@media print{body{background:#fff!important}#root{display:none!important}#impresion{padding:${imprimir === "termica" ? "2mm" : "0"}}@page{size:${imprimir === "termica" ? `${ancho}mm auto` : "A4"};margin:${imprimir === "termica" ? "0" : "12mm"}}}`}</style>
      {imprimir === "termica" ? <Hoja r={r} negocio={negocio} img={img} termica /> : <><Hoja r={r} negocio={negocio} img={img} copia="Cliente" /><div style={{ borderTop: "2px dashed #999", margin: "10mm 0" }} /><Hoja r={r} negocio={negocio} copia="Taller" /></>}
    </div>, document.body)}
  </div>
}
