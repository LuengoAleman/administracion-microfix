import { useRef, useState } from "react"
import { crearPago } from "../../services/guardiaService.js"
import { C, ghostButtonStyle, primaryButtonStyle } from "../../styles/theme.js"
import { fmtMoney } from "../../utils/formatters.js"
import { achicar } from "../../utils/imagen.js"

const boton = { ...primaryButtonStyle, width: "100%", padding: 15, fontSize: 16 }
// Mercado Pago si está conectado, o transferencia con comprobante
export function Pagar({ codigo, monto, alias, titular, link, mp, mandar, onListo, concepto = "la seña" }) {
  const [medio, setMedio] = useState(mp ? "tarjeta" : "alias")
  const [ocupado, setOcupado] = useState("")
  const [error, setError] = useState("")
  const [copiado, setCopiado] = useState(false)
  const archivo = useRef(null)
  async function conMp() {
    setOcupado("mp"); setError("")
    const { data, error } = await crearPago(codigo)
    if (data?.url) return window.location.assign(data.url)
    setOcupado(""); if (data?.pagado) return onListo(); setError(error)
  }
  async function subir(f) {
    setOcupado("archivo"); setError("")
    try {
      if (f.type === "application/pdf" && f.size > 5e6) throw 0
      const { data, error } = await mandar(codigo, f.type === "application/pdf" ? f : await achicar(f, 1600))
      if (error || !data) setError("No pudimos recibir el comprobante. Si pasó mucho tiempo, puede que el pedido haya vencido. Escribinos.")
    } catch { setError("Ese archivo no sirve. Mandá una captura o un PDF de hasta 5 MB.") }
    await onListo(); setOcupado("")
  }
  const opcion = (id, icono, titulo, texto) => <button key={id} type="button" aria-pressed={medio === id} onClick={() => { setMedio(id); setError("") }} style={{ ...ghostButtonStyle, color: C.text, textAlign: "left", padding: 13, display: "block", width: "100%", marginTop: 8, whiteSpace: "normal", ...(medio === id ? { borderColor: C.accent, background: C.surface } : {}) }}><b style={{ fontSize: 16 }}>{icono} {titulo}</b><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", marginTop: 3 }}>{texto}</div></button>
  return <div style={{ marginTop: 16, background: C.surface2, borderRadius: 10, padding: 14 }}>
    {mp && <div role="group" aria-label="Cómo querés pagar" style={{ marginBottom: 16 }}><b>¿Cómo querés pagar?</b>
      {opcion("tarjeta", "💳", "Tarjeta de débito o crédito", "También con dinero en Mercado Pago. Se confirma solo.")}
      {opcion("alias", "🏦", "Transferencia al alias", "Después adjuntás el comprobante.")}</div>}
    {medio === "tarjeta" && <><button type="button" style={{ ...boton, background: "#009ee3", color: "#fff" }} disabled={!!ocupado} onClick={conMp}>{ocupado === "mp" ? "Abriendo..." : `Pagar ${fmtMoney(monto)}`}</button><p style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", textAlign: "center", margin: "8px 0 0" }}>Los datos de tu tarjeta los cargás en la página de Mercado Pago. El taller no los ve.</p></>}
    {medio === "alias" && <><div>1. {link ? "Pagá" : "Transferí"} {concepto}: <b style={{ fontSize: 20 }}>{fmtMoney(monto)}</b></div>
    {link && <a href={link} target="_blank" rel="noreferrer" style={{ ...boton, display: "block", boxSizing: "border-box", textAlign: "center", textDecoration: "none", margin: "10px 0" }}>Pagar con link</a>}{link && <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>Si te pide el monto, poné {fmtMoney(monto)}. {alias && "También podés transferir al alias:"}</div>}
    {alias ? <button type="button" onClick={() => navigator.clipboard?.writeText(alias).then(() => setCopiado(true))} style={{ ...ghostButtonStyle, width: "100%", color: C.text, margin: "8px 0", fontSize: 16 }}>Alias: <b>{alias}</b> {copiado ? "✓ copiado" : "📋"}</button> : !link && <p>Pedinos el alias por WhatsApp.</p>}
    {titular && <div style={{ color: "var(--c-sub,#a3a9bf)", fontSize: 14 }}>A nombre de <b style={{ color: C.text }}>{titular}</b>. Fijate que coincida antes de confirmar.</div>}
    <div style={{ margin: "14px 0 8px" }}>2. Adjuntá el comprobante (PDF o captura)</div>
    <input ref={archivo} type="file" aria-label="Comprobante" accept="image/*,application/pdf" hidden onChange={e => { const f = e.target.files[0]; e.target.value = ""; if (f) subir(f) }} />
    <button type="button" style={boton} disabled={!!ocupado} onClick={() => archivo.current.click()}>{ocupado === "archivo" ? "Enviando..." : "📎 Adjuntar comprobante"}</button></>}
    {error && <p role="alert" style={{ color: "#ff8fa3", textAlign: "center", marginBottom: 0 }}>{error}</p>}
  </div>
}
