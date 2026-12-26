import { useState } from "react"
import { consultarEstado } from "../services/consultaService.js"
import { C, cardStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { fmtDate } from "../utils/formatters.js"
import "../styles/global.css"

const TEXTO = {
  "Ingresado": ["📥", "Recibimos tu equipo", "Está en espera de revisión."],
  "Diagnosticando": ["🔎", "En diagnóstico", "Lo estamos revisando."],
  "En reparación": ["🔧", "En reparación", "Estamos trabajando en tu equipo."],
  "Listo": ["✅", "¡Listo para retirar!", "Ya podés pasar a buscarlo."],
  "Entregado": ["📦", "Entregado", "Ya retiraste este equipo."],
  "Sin solución": ["💬", "Necesitamos hablar con vos", "Comunicate con nosotros para coordinar."],
}
// Página pública: el cliente entra con el link, sin usuario ni contraseña.
export function ConsultaEstado() {
  const [dato, setDato] = useState("")
  const [res, setRes] = useState(null)
  const [error, setError] = useState("")
  const [cargando, setCargando] = useState(false)
  async function buscar(e) {
    e.preventDefault(); setCargando(true); setError(""); setRes(null)
    const { data, error } = await consultarEstado(dato)
    setCargando(false)
    if (error) setError(/Demasiadas/.test(error.message) ? error.message : "No pudimos consultar ahora. Probá de nuevo en un rato.")
    else setRes(data || [])
  }
  return <main style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "system-ui,'Segoe UI',sans-serif", display: "flex", justifyContent: "center", padding: "40px 20px" }}>
    <div style={{ width: "100%", maxWidth: 420 }}>
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <div style={{ width: 60, height: 60, background: C.accent, borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 24, color: C.bg, margin: "0 auto 14px" }}>MX</div>
        <h1 style={{ fontSize: 24, margin: 0 }}>¿Cómo va mi reparación?</h1>
        <p style={{ color: "#a3a9bf", fontSize: 14, margin: "8px 0 0" }}>Ingresá tu DNI o el número de orden.</p>
      </div>
      <form onSubmit={buscar} style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
        <input aria-label="DNI o número de orden" value={dato} onChange={e => setDato(e.target.value)} required autoFocus maxLength={20} placeholder="30123456 u ORD-0012" style={{ ...inputStyle, fontSize: 18, padding: 14, textAlign: "center" }} />
        <button disabled={cargando} style={{ ...primaryButtonStyle, padding: 14, fontSize: 16 }}>{cargando ? "Buscando..." : "Consultar"}</button>
      </form>
      <div aria-live="polite">
        {error && <p style={{ color: C.danger, textAlign: "center" }}>{error}</p>}
        {res?.length === 0 && <p style={{ textAlign: "center", color: "#a3a9bf" }}>No encontramos una orden con ese dato. Revisá el número o escribinos.</p>}
        {res?.map((r, i) => {
          const [icono, titulo, detalle] = TEXTO[r.estado] || ["🔧", r.estado, ""]
          return <div key={i} style={{ ...cardStyle, marginBottom: 12, borderColor: r.estado === "Listo" ? C.accent : C.border }}>
            <div style={{ fontSize: 13, color: "#a3a9bf" }}>{r.nro_orden} · {r.equipo}</div>
            <div style={{ fontSize: 20, fontWeight: 800, margin: "8px 0 4px", color: r.estado === "Listo" ? C.accent : C.text }}>{icono} {titulo}</div>
            <div style={{ fontSize: 14 }}>{detalle}</div>
            {r.ingreso && <div style={{ fontSize: 12, color: "#a3a9bf", marginTop: 8 }}>Ingresó el {fmtDate(r.ingreso)}</div>}
          </div>
        })}
      </div>
    </div>
  </main>
}
