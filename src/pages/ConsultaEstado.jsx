import { TrasladoCliente } from "../components/viajes/TrasladoCliente.jsx"
import { Logo, useEmpresa } from "../components/common/Logo.jsx"
import { Condiciones } from "../components/common/Condiciones.jsx"
import { useEffect, useState } from "react"
import { DescargarOrden } from "../components/orden/DescargarOrden.jsx"
import { VerPrecio } from "../components/orden/VerPrecio.jsx"
import { consultarEstado, responderPresupuesto, verOrden } from "../services/consultaService.js"
import { C, cardStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { fmtDate, fmtMoney } from "../utils/formatters.js"
import "../styles/global.css"

const TEXTO = {
  "Ingresado": ["📥", "Recibimos tu equipo", "Está en espera de revisión."],
  "Diagnosticando": ["🔎", "En diagnóstico", "Lo estamos revisando."],
  "Presupuestado": ["🧾", "Tu presupuesto está listo", "Poné tu celular acá abajo para verlo y responder."],
  "En reparación": ["🔧", "En reparación", "Estamos trabajando en tu equipo."],
  "Listo": ["🔎", "Reparado", "Le hacemos el control final y te avisamos para que lo retires."],
  "Listo para retirar": ["✅", "¡Listo para retirar!", "Ya podés pasar a buscarlo."],
  "Cliente notificado": ["✅", "¡Listo para retirar!", "Ya podés pasar a buscarlo."],
  "Entregado": ["📦", "Retirado", "Ya retiraste este equipo."],
  "Sin solución": ["💬", "No se pudo reparar", "Te avisamos cuando puedas pasar a retirarlo."],
}
function OrdenCliente({ codigo }) {
  const [o, setO] = useState(undefined)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState("")
  const cargar = () => verOrden(codigo).then(({ data, error }) => { setO(error ? null : data); if (error) setError("No pudimos abrir la orden. Probá de nuevo en un rato.") })
  useEffect(() => { cargar() }, [])
  async function responder(acepta) {
    if (!acepta && !confirm("¿Seguro que no querés hacer la reparación?")) return
    setOcupado(true); setError("")
    const { data, error } = await responderPresupuesto(codigo, acepta)
    if (error || !data) setError("No se pudo registrar la respuesta. Escribinos por WhatsApp.")
    await cargar(); setOcupado(false)
  }
  if (o === undefined) return <p style={{ textAlign: "center" }}>Cargando...</p>
  if (!o) return <p style={{ textAlign: "center", color: "var(--c-sub,#a3a9bf)" }}>{error || "No encontramos esta orden."}</p>
  const rechazado = o.presupuesto === "Rechazado" && o.estado === "Presupuestado"
  const [icono, titulo, detalle] = rechazado ? ["📦", "No aceptaste el presupuesto", "Te preparamos el equipo para que lo retires."] : o.estado === "Presupuestado" ? ["🧾", "Tu presupuesto está listo", "Miralo y decinos si avanzamos."] : TEXTO[o.estado] || ["🔧", o.estado, ""]
  return <div style={{ ...cardStyle, borderColor: C.accent }}>
    <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>{o.nro_orden} · {o.equipo}</div>
    <div style={{ fontSize: 22, fontWeight: 800, margin: "8px 0 4px" }}>{icono} {titulo}</div>
    <div style={{ fontSize: 14 }}>{detalle}</div>
    <TrasladoCliente codigo={codigo} onCambio={cargar} />
    {o.informe && <div style={{ marginTop: 14, padding: 12, background: C.surface2, borderRadius: 8, fontSize: 14, whiteSpace: "pre-wrap" }}><b>Informe del técnico</b><br />{o.informe}</div>}
    {o.total != null && !rechazado && <div style={{ marginTop: 14, display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><span>Total{o.sena > 0 && ` (seña ${fmtMoney(o.sena)})`}</span><b style={{ fontSize: 26, color: C.accent }}>{fmtMoney(o.total)}</b></div>}
    {o.condiciones && <details style={{ marginTop: 14, fontSize: 13 }}><summary style={{ cursor: "pointer", fontWeight: 700 }}>Lo que tenés que saber</summary><Condiciones texto={o.condiciones} style={{ marginTop: 8 }} /></details>}
    {o.presupuesto === "Enviado" && o.estado === "Presupuestado" && <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 14 }}>
      <button disabled={ocupado} onClick={() => responder(true)} style={{ ...primaryButtonStyle, padding: 14, fontSize: 16 }}>Aceptar y reparar</button>
      <button disabled={ocupado} onClick={() => responder(false)} style={{ background: "none", border: `1px solid ${C.border}`, borderRadius: 7, color: C.text, padding: 12, cursor: "pointer" }}>No, gracias</button>
    </div>}
    {error && <p role="alert" style={{ color: "#ff8fa3" }}>{error}</p>}
    <DescargarOrden codigo={codigo} />
    {o.ingreso && <div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)", marginTop: 12 }}>Ingresó el {fmtDate(o.ingreso)}</div>}
  </div>
}
// Página pública: el cliente entra con el link, sin usuario ni contraseña.
export function ConsultaEstado({ codigo }) {
  const empresa = useEmpresa()
  const [dato, setDato] = useState("")
  const [res, setRes] = useState(null)
  const [error, setError] = useState("")
  const [cargando, setCargando] = useState(false)
  // Lo que escribió en la página principal llega por la pestaña, no por la dirección, para no dejar el DNI a la vista
  useEffect(() => { let d = ""; try { d = sessionStorage.getItem("microfix-consulta") || ""; sessionStorage.removeItem("microfix-consulta") } catch { /* sin almacenamiento */ } if (d && !codigo) { setDato(d); buscar(null, d) } }, [])
  async function buscar(e, d = dato) {
    e?.preventDefault(); setCargando(true); setError(""); setRes(null)
    const { data, error } = await consultarEstado(d)
    setCargando(false)
    if (error) setError(/Demasiadas/.test(error.message) ? error.message : "No pudimos consultar ahora. Probá de nuevo en un rato.")
    else setRes(data || [])
  }
  return <main style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "system-ui,'Segoe UI',sans-serif", display: "flex", justifyContent: "center", padding: "40px 20px" }}>
    <div style={{ width: "100%", maxWidth: 420 }}>
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <Logo empresa={empresa} alto={60} style={{ margin: "0 auto 14px" }} />
        <h1 style={{ fontSize: 24, margin: 0 }}>¿Cómo va mi reparación?</h1>
        {!codigo && <p style={{ color: "var(--c-sub,#a3a9bf)", fontSize: 14, margin: "8px 0 0" }}>Ingresá tu DNI o el número de orden.</p>}
      </div>
      {<div style={{ marginBottom: 14 }}><button type="button" onClick={() => { if (codigo) window.location.href = "/?estado"; else if (res) { setRes(null); setDato("") } else window.location.href = "/?inicio" }} style={{ ...ghostButtonStyle, color: C.text, padding: "9px 16px" }}>← {codigo ? "Consultar otra reparación" : "Volver"}</button></div>}
      {codigo ? <OrdenCliente codigo={codigo} /> : <><form onSubmit={buscar} style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
        <input aria-label="DNI o número de orden" value={dato} onChange={e => setDato(e.target.value)} required autoFocus maxLength={20} placeholder="30123456 u ORD-0012" style={{ ...inputStyle, fontSize: 18, padding: 14, textAlign: "center" }} />
        <button disabled={cargando} style={{ ...primaryButtonStyle, padding: 14, fontSize: 16 }}>{cargando ? "Buscando..." : "Consultar"}</button>
      </form>
      <div aria-live="polite">
        {error && <p style={{ color: C.danger, textAlign: "center" }}>{error}</p>}
        {res?.length === 0 && <p style={{ textAlign: "center", color: "var(--c-sub,#a3a9bf)" }}>No encontramos una orden con ese dato. Revisá el número o escribinos.</p>}
        {res?.map((r, i) => {
          const [icono, titulo, detalle] = TEXTO[r.estado] || ["🔧", r.estado, ""]
          return <div key={i} style={{ ...cardStyle, marginBottom: 12, borderColor: ["Listo para retirar", "Cliente notificado"].includes(r.estado) ? C.accent : C.border }}>
            <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>{r.nro_orden} · {r.equipo}</div>
            <div style={{ fontSize: 20, fontWeight: 800, margin: "8px 0 4px", color: ["Listo para retirar", "Cliente notificado"].includes(r.estado) ? C.accent : C.text }}>{icono} {titulo}</div>
            <div style={{ fontSize: 14 }}>{detalle}</div>
            {r.ingreso && <div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)", marginTop: 8 }}>Ingresó el {fmtDate(r.ingreso)}</div>}
          </div>
        })}
        {res?.length > 0 && <VerPrecio dni={dato.replace(/\D/g, "").length >= 7 ? dato : ""} />}
      </div></>}
    </div>
  </main>
}
