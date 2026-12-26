import { useRef, useState } from "react"
import { crearPago } from "../../services/guardiaService.js"
import { C, ghostButtonStyle, primaryButtonStyle } from "../../styles/theme.js"
import { fmtMoney } from "../../utils/formatters.js"
import { achicar } from "../../utils/imagen.js"

const boton = { ...primaryButtonStyle, width: "100%", padding: 15, fontSize: 16 }
// Mercado Pago si está conectado, o transferencia con comprobante
export function Pagar({ codigo, monto, alias, titular, mp, mandar, onListo, concepto = "la seña" }) {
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
  return <div style={{ marginTop: 16, background: C.surface2, borderRadius: 10, padding: 14 }}>
    {mp && <><button type="button" style={{ ...boton, background: "#009ee3", color: "#fff" }} disabled={!!ocupado} onClick={conMp}>{ocupado === "mp" ? "Abriendo..." : `Pagar ${fmtMoney(monto)} con Mercado Pago`}</button><p style={{ fontSize: 13, color: "#a3a9bf", textAlign: "center", margin: "6px 0 14px" }}>Se confirma solo, sin mandar comprobante.</p><b>O por transferencia:</b></>}
    <div style={{ marginTop: mp ? 8 : 0 }}>1. Transferí {concepto}: <b style={{ fontSize: 20 }}>{fmtMoney(monto)}</b></div>
    {alias ? <button type="button" onClick={() => navigator.clipboard?.writeText(alias).then(() => setCopiado(true))} style={{ ...ghostButtonStyle, width: "100%", color: C.text, margin: "8px 0", fontSize: 16 }}>Alias: <b>{alias}</b> {copiado ? "✓ copiado" : "📋"}</button> : <p>Pedinos el alias por WhatsApp.</p>}
    {titular && <div style={{ color: "#a3a9bf", fontSize: 13 }}>A nombre de {titular}</div>}
    <div style={{ margin: "14px 0 8px" }}>2. Adjuntá el comprobante (PDF o captura)</div>
    <input ref={archivo} type="file" aria-label="Comprobante" accept="image/*,application/pdf" hidden onChange={e => { const f = e.target.files[0]; e.target.value = ""; if (f) subir(f) }} />
    <button type="button" style={mp ? { ...ghostButtonStyle, width: "100%", padding: 14, color: C.text } : boton} disabled={!!ocupado} onClick={() => archivo.current.click()}>{ocupado === "archivo" ? "Enviando..." : "📎 Adjuntar comprobante"}</button>
    {error && <p role="alert" style={{ color: "#ff8fa3", textAlign: "center", marginBottom: 0 }}>{error}</p>}
  </div>
}
