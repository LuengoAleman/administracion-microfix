import { BotonCerrar } from "../common/BotonCerrar.jsx"
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { leerNegocio, NEGOCIO_BASE } from "../../services/negocioService.js"
import { C, cardStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { resumenMarcas } from "../../logic/marcas.js"
import { fotoParaPdf } from "../../utils/imagen.js"
import { fotosDe } from "../../services/fotosService.js"
import { guardarImpresoras, hayImpresoras, leerImpresoras, lugarEtiqueta } from "../../utils/impresoras.js"
import { Impresoras } from "./Impresoras.jsx"
import { condicionesDe, datosOrden, pdfOrden, qr } from "../../utils/comprobante.js"
import { contactoDe, fiscalDe, redesDe } from "../../logic/empresa.js"
import { fmtDate, linkConsulta, linkOrden, waLink } from "../../utils/formatters.js"

function Hoja({ r, negocio, img, termica, copia }) {
  const linea = { borderTop: "1px dashed #000", margin: "6px 0" }
  return <div style={{ color: "#000", background: "#fff", fontFamily: "Arial,sans-serif", fontSize: termica ? 11 : 13, lineHeight: 1.35, overflowWrap: "anywhere" }}>
    <div style={{ textAlign: termica ? "center" : "left", display: termica ? "block" : "flex", justifyContent: "space-between" }}>
      <div>{negocio.logo && <img src={negocio.logo} alt="" style={{ maxHeight: termica ? "16mm" : "18mm", maxWidth: termica ? "90%" : "60mm", display: "block", margin: termica ? "0 auto 4px" : "0 0 4px" }} />}<div style={{ fontSize: termica ? 18 : negocio.logo ? 15 : 22, fontWeight: 900 }}>{negocio.nombre}</div><div>{contactoDe(negocio).join(" · ")}</div></div>
      <div style={{ textAlign: termica ? "center" : "right" }}><div style={{ fontSize: termica ? 20 : 22, fontWeight: 900 }}>{r.nro_orden}</div><div>{fmtDate(r.fecha)}{copia && ` · ${copia}`}</div></div>
    </div>
    <div style={linea} />
    <div style={{ display: termica ? "block" : "flex", gap: 20 }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "inherit" }}><tbody>{datosOrden(r).map(([k, v]) => <tr key={k}><td style={{ fontWeight: 700, verticalAlign: "top", paddingRight: 6, whiteSpace: "nowrap" }}>{k}</td><td>{v}</td></tr>)}</tbody></table>
      {img && <div style={{ textAlign: "center", flexShrink: 0 }}><img src={img} alt="Código QR" style={{ width: termica ? "32mm" : "34mm", margin: "4px auto", display: "block" }} />Escaneá para ver<br />tu reparación</div>}
    </div>
    {condicionesDe(r, negocio) && <><div style={linea} /><div style={{ fontSize: termica ? 9 : 10, whiteSpace: "pre-wrap" }}>{condicionesDe(r, negocio)}</div></>}
    <div style={{ marginTop: termica ? 26 : 34, borderTop: "1px solid #000", paddingTop: 2, textAlign: "center", width: termica ? "100%" : 220 }}>Firma del cliente</div>
    {[redesDe(negocio), fiscalDe(negocio)].filter(l => l.length).map((l, i) => <div key={i} style={{ fontSize: termica ? 9 : 10, marginTop: i ? 0 : 8, textAlign: termica ? "center" : "left" }}>{l.join(" · ")}</div>)}
  </div>
}

function Etiqueta({ r, img, l }) {
  const m = Math.min(3, l.h * .07), qrMm = Math.min(l.h - 2 * m, l.w * .42), letra = Math.min(qrMm / 7, (l.w - qrMm) / 11)
  return <div data-etiqueta style={{ position: "absolute", left: `${l.x}mm`, top: `${l.y}mm`, width: `${l.w}mm`, height: `${l.h}mm`, padding: `${m}mm`, boxSizing: "border-box", display: "flex", gap: "2mm", alignItems: "center", overflow: "hidden", color: "#000", background: "#fff", fontFamily: "Arial,sans-serif", lineHeight: 1.2 }}><img src={img} alt="Código QR" style={{ width: `${qrMm}mm`, flexShrink: 0 }} /><div style={{ fontSize: `${letra}mm`, minWidth: 0, overflowWrap: "anywhere" }}><b style={{ fontSize: "1.55em", whiteSpace: "nowrap" }}>{r.nro_orden}</b><br />{r.marca} {r.modelo}<br />{r.tipo}<br />{r.cliente_nombre}{r.gremio && " (gremio)"}</div></div>
}

export function OrdenServicio({ r: orden, toast, onCerrar, children }) {
  const [danos, setDanos] = useState("")
  const r = { ...orden, danos }
  // Las fotos se preparan al abrir la orden, así el PDF sale en el momento
  const fotos = useRef(null)
  const preparar = async () => { const l = ((await fotosDe(orden.id)).data || []).filter(f => f.momento === "ingreso").sort((a, b) => (b.cara || "").localeCompare(a.cara || "")).slice(0, 4); setDanos(resumenMarcas(l)); return Promise.all(l.map(f => fotoParaPdf(f))) }
  useEffect(() => { fotos.current = preparar() }, [orden.id])
  const [negocio, setNegocio] = useState(NEGOCIO_BASE)
  const [img, setImg] = useState("")
  const [imprimir, setImprimir] = useState(null)
  // El ticket necesita su largo exacto: se mide antes de imprimir
  const papel = useRef(null)
  const [largo, setLargo] = useState(200)
  const [qrGrande, setQrGrande] = useState(false)
  useEffect(() => { leerNegocio().then(({ data }) => data && setNegocio(data)) }, [])
  useEffect(() => { qr(linkOrden(r), 480).then(setImg) }, [r.codigo])
  useEffect(() => {
    if (!imprimir) return
    const fin = () => { if (imprimir === "etiqueta" && lugar.siguiente !== undefined) setImp(guardarImpresoras({ ...imp, etiqueta: { ...etiqueta, lugar: lugar.siguiente } })); setImprimir(null) }
    window.addEventListener("afterprint", fin)
    if (imprimir === "termica" && papel.current) setLargo(Math.ceil(papel.current.offsetHeight / 96 * 25.4) + 6)
    const t = setTimeout(() => window.print(), 200)
    return () => { clearTimeout(t); window.removeEventListener("afterprint", fin) }
  }, [imprimir])
  const mensaje = `Hola ${r.cliente_nombre}! Recibimos tu ${r.marca} ${r.modelo} ✅\nOrden: *${r.nro_orden}*\n\nSeguí tu reparación y descargá tu orden en PDF acá:\n${linkOrden(r)}\n\nSi perdés el link, consultá con tu DNI en ${linkConsulta()}\n\n${[negocio.nombre, ...contactoDe(negocio)].filter(Boolean).join("\n")}`
  const enCelular = /Android|iPhone|iPad/i.test(navigator.userAgent)
  // WhatsApp Web no deja adjuntar desde otra página: se abre el chat y el PDF queda descargado para arrastrarlo
  function pdfPorWhatsapp() {
    if (enCelular) return pdf(true)
    window.open(waLink(r.cliente_tel, mensaje), "_blank"); pdf(false, "PDF descargado: arrastralo al chat de WhatsApp")
  }
  async function pdf(compartir, aviso = "PDF descargado") {
    try {
      let l = await fotos.current
      // Pueden haberse sacado después de abrir la orden, o haber fallado por la señal
      if (!l?.length || l.includes(null)) l = await (fotos.current = preparar())
      if (l.includes(null)) toast("No se pudo cargar alguna foto: el PDF sale sin ella", "warn")
      const archivo = await pdfOrden(r, negocio, l.filter(Boolean))
      if (compartir && navigator.canShare?.({ files: [archivo] })) return await navigator.share({ files: [archivo], text: mensaje })
      const a = document.createElement("a"); a.href = URL.createObjectURL(archivo); a.download = archivo.name; a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      toast(aviso)
    } catch (e) { if (e.name !== "AbortError") toast("No se pudo armar el PDF", "err") }
  }
  const [imp, setImp] = useState(leerImpresoras)
  const [ajustar, setAjustar] = useState(false)
  const { comprobante, etiqueta } = imp, hoja = comprobante.tipo !== "termica", lugar = lugarEtiqueta(etiqueta, comprobante.ancho)
  // La primera vez en cada puesto se pregunta qué impresora hay
  const pedir = que => hayImpresoras() ? setImprimir(que) : setAjustar(true)
  const boton = { ...ghostButtonStyle, color: C.text, padding: "12px 14px" }
  return <div style={{ ...cardStyle, borderColor: C.accent }}>
    {onCerrar && <BotonCerrar onClick={onCerrar} />}
    <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "center" }}>
      <div style={{ flex: 1, minWidth: 220 }}>
        <div style={{ fontSize: 13, color: C.accent, fontWeight: 700 }}>Orden de servicio</div>
        <div style={{ fontSize: 30, fontWeight: 900 }}>{r.nro_orden}</div>
        <div>{r.cliente_nombre} · {r.marca} {r.modelo}</div>{danos && <div style={{ fontSize: 13, color: C.warn, marginTop: 4 }}>⚠️ Daños al ingresar: {danos}</div>}{children}
      </div>
      {img && <button type="button" onClick={() => setQrGrande(true)} aria-label="Agrandar código QR" style={{ background: "#fff", border: "none", borderRadius: 10, padding: 8, cursor: "pointer" }}><img src={img} alt="Código QR para el cliente" style={{ width: 130, display: "block" }} /></button>}
    </div>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
      {comprobante.tipo !== "no" && <button style={{ ...boton, borderColor: C.accent, color: C.accent }} onClick={() => pedir(hoja ? "hoja" : "termica")}>🖨️ Imprimir comprobante</button>}
      {etiqueta.tipo !== "mano" && <button style={{ ...boton, borderColor: C.accent, color: C.accent }} onClick={() => pedir("etiqueta")}>🏷️ Imprimir etiqueta</button>}
      <button style={boton} aria-expanded={ajustar} onClick={() => setAjustar(!ajustar)}>⚙️ Mis impresoras</button>
      <button style={boton} onClick={() => setQrGrande(true)}>🔳 QR en pantalla</button>
      <button style={boton} onClick={() => pdf(false)}>📄 Descargar PDF</button>
      {r.cliente_tel && <button style={{ ...boton, color: "#25d366", borderColor: "#25d366" }} onClick={() => window.open(waLink(r.cliente_tel, mensaje), "_blank")}>📲 Enviar por WhatsApp</button>}
      {r.cliente_tel && <button style={{ ...boton, color: "#25d366", borderColor: "#25d366" }} onClick={pdfPorWhatsapp}>📎 WhatsApp con PDF adjunto</button>}
    </div>
    {ajustar && <div style={{ borderTop: `1px solid ${C.border}`, marginTop: 16, paddingTop: 16 }}><Impresoras valor={imp} onCambio={setImp} /><button style={{ ...boton, borderColor: C.accent, color: C.accent, marginTop: 14 }} onClick={() => { guardarImpresoras(imp); setAjustar(false) }}>Listo</button></div>}
    {qrGrande && <div role="dialog" aria-label="Código QR" onClick={() => setQrGrande(false)} style={{ position: "fixed", inset: 0, background: "#fff", color: "#000", zIndex: 300, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
      <button type="button" aria-label="Cerrar código QR" style={{ position: "absolute", top: 16, right: 16, fontSize: 22, padding: "8px 16px", background: "#fff", color: "#000", border: "2px solid #000", borderRadius: 10, cursor: "pointer" }}>✕</button><div style={{ fontSize: 26, fontWeight: 900 }}>{r.nro_orden}</div><img src={img} alt="Código QR grande" style={{ width: "min(80vw,60vh)" }} /><div style={{ fontSize: 18 }}>Escaneá con tu celular para seguir la reparación</div><div style={{ color: "#666", marginTop: 10 }}>Tocá para cerrar</div>
    </div>}
    {imprimir && createPortal(<div id="impresion" ref={papel}>
      <style>{`@media screen{#impresion{position:absolute;left:-9999px;top:0;width:${comprobante.ancho}mm;box-sizing:border-box;padding:2mm}}@media print{html,body{background:#fff!important;margin:0!important}#root{display:none!important}#impresion{padding:${imprimir === "termica" ? "2mm" : "0"}}@page{size:${imprimir === "hoja" ? comprobante.papel : imprimir === "etiqueta" ? lugar.pagina : `${comprobante.ancho}mm ${largo}mm`};margin:${imprimir === "hoja" ? "12mm" : "0"}}}`}</style>
      {imprimir === "etiqueta" && <Etiqueta r={r} img={img} l={lugar} />}
      {imprimir === "termica" && <Hoja r={r} negocio={negocio} img={img} termica />}
      {imprimir === "hoja" && <><Hoja r={r} negocio={negocio} img={img} copia="Cliente" />{comprobante.copias === 2 && <><div style={{ borderTop: "2px dashed #999", margin: "10mm 0" }} /><Hoja r={r} negocio={negocio} copia="Taller" /></>}</>}
    </div>, document.body)}
  </div>
}
