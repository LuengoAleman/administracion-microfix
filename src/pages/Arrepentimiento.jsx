import { useState } from "react"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { pedirArrepentimiento } from "../services/guardiaService.js"
import { C, cardStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import "../styles/global.css"

const grande = { ...inputStyle, fontSize: 16, padding: 13 }
export function Arrepentimiento() {
  const codigo = new URLSearchParams(window.location.search).get("arrepentimiento") || ""
  const [f, setF] = useState({ nombre: "", telefono: "", detalle: "" })
  const [numero, setNumero] = useState("")
  const [error, setError] = useState("")
  const [ocupado, setOcupado] = useState(false)
  const c = k => ({ value: f[k], onChange: e => { setF({ ...f, [k]: e.target.value }); setError("") }, style: grande })
  async function mandar(e) {
    e.preventDefault(); setOcupado(true)
    const { data, error } = await pedirArrepentimiento({ ...f, codigo })
    setOcupado(false)
    if (error || data?.error) return setError(data?.error || "No pudimos enviarlo. Probá de nuevo.")
    setNumero(data.numero)
  }
  return <main style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "system-ui,'Segoe UI',sans-serif", padding: "28px 18px" }}><div style={{ maxWidth: 480, margin: "0 auto" }}>
    <a href="/?inicio" style={{ ...ghostButtonStyle, display: "inline-block", color: C.text, padding: "9px 16px", textDecoration: "none" }}>← Volver</a>
    <h1 style={{ fontSize: 27, margin: "18px 0 6px" }}>Botón de arrepentimiento</h1>
    {numero ? <div role="status" style={{ ...cardStyle, marginTop: 14 }}><b>Recibimos tu pedido</b><div style={{ fontSize: 28, fontWeight: 800, color: C.accent, margin: "10px 0" }}>{numero}</div><p style={{ margin: 0 }}>Guardá este número. Te contestamos por WhatsApp dentro de las 24 horas.</p></div>
      : <><p style={{ lineHeight: 1.6 }}>Si contrataste por esta web, tenés 10 días corridos para arrepentirte y te devolvemos lo que pagaste. No aplica a un servicio que ya se hizo.</p>
        <form onSubmit={mandar} style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: 14 }}>
          <FieldGroup label="Nombre y apellido"><input aria-label="Nombre y apellido" {...c("nombre")} required minLength={3} autoComplete="name" /></FieldGroup>
          <FieldGroup label="Celular, con código de área"><input aria-label="Celular" type="tel" {...c("telefono")} required autoComplete="tel" /></FieldGroup>
          <FieldGroup label="Qué contrataste (opcional)"><textarea aria-label="Detalle" {...c("detalle")} maxLength={500} /></FieldGroup>
          {error && <p role="alert" style={{ color: "#ff8fa3", margin: 0 }}>{error}</p>}
          <button style={{ ...primaryButtonStyle, padding: 15, fontSize: 16 }} disabled={ocupado}>{ocupado ? "Enviando..." : "Pedir la cancelación"}</button>
        </form></>}
  </div></main>
}
