import { useEffect, useState } from "react"
import { resumenMarcas } from "../../logic/marcas.js"
import { fotoParaPdf } from "../../utils/imagen.js"
import { fotosOrden, ordenCliente, temaOrden } from "../../services/consultaService.js"
import { C, ghostButtonStyle, primaryButtonStyle } from "../../styles/theme.js"
import { pdfOrden } from "../../utils/comprobante.js"
import { fmtMoney } from "../../utils/formatters.js"
// Desde el link personal: baja la misma orden del mostrador y, si ya está lista, muestra cómo pagar
export function DescargarOrden({ codigo }) {
  const [d, setD] = useState(null)
  const [estado, setEstado] = useState("")
  const [copiado, setCopiado] = useState(false)
  useEffect(() => { ordenCliente(codigo).then(({ data }) => setD(data)) }, [codigo])
  if (!d) return null
  async function bajar() {
    setEstado("Armando el PDF...")
    try {
      const [fotos, { data: tema }] = await Promise.all([fotosOrden(codigo).then(l => Promise.all(l.map(x => fotoParaPdf(x)))), temaOrden(codigo)])
      const f = await pdfOrden({ ...d.orden, danos: resumenMarcas(d.fotos) }, { ...d.negocio, tema }, fotos.filter(Boolean)), a = document.createElement("a")
      a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); setEstado("")
    } catch { setEstado("No pudimos armar el PDF. Probá de nuevo.") }
  }
  const p = d.pago
  return <>
    {p && (p.link || p.alias) && <div style={{ marginTop: 14, background: C.surface2, borderRadius: 10, padding: 14 }}><b>Te falta pagar {fmtMoney(p.saldo)}</b><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", margin: "2px 0 8px" }}>Podés pagarlo ahora o al retirar. Si pagás ahora, traé el comprobante.</div>
      {p.link && <a href={p.link} target="_blank" rel="noreferrer" style={{ ...primaryButtonStyle, display: "block", textAlign: "center", textDecoration: "none", padding: 13, marginBottom: 8 }}>Pagar con link</a>}
      {p.alias && <button type="button" onClick={() => navigator.clipboard?.writeText(p.alias).then(() => setCopiado(true))} style={{ ...ghostButtonStyle, color: C.text, width: "100%" }}>Alias: <b>{p.alias}</b> {copiado ? "✓ copiado" : "📋"}</button>}{p.alias && p.titular && <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", marginTop: 6 }}>A nombre de <b style={{ color: C.text }}>{p.titular}</b></div>}</div>}
    <button type="button" onClick={bajar} style={{ ...ghostButtonStyle, color: C.text, width: "100%", padding: 13, marginTop: 14 }}>📄 Descargar mi orden (PDF)</button>
    {estado && <div role="status" style={{ fontSize: 13, textAlign: "center", marginTop: 6 }}>{estado}</div>}
  </>
}
