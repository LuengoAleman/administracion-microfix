import { Condiciones } from "../components/common/Condiciones.jsx"
import { useEffect, useState } from "react"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { BuscadorModelo } from "../components/equipo/BuscadorModelo.jsx"
import { Pagar } from "../components/turnos/Pagar.jsx"
import { WHATSAPP } from "../config/catalogs.js"
import { leerEnvio } from "../logic/envios.js"
import { completarGuardia, mandarPagoGuardia, opcionesGuardia, pedirGuardia, verGuardia, verificarPago } from "../services/guardiaService.js"
import { C, cardStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { fmtMoney, waLink } from "../utils/formatters.js"
import "../styles/global.css"

const grande = { ...inputStyle, fontSize: 16, padding: 13 }, suave = "var(--c-sub,#a3a9bf)", urgente = "var(--c-accent2,#ff6b35)"
const boton = { ...primaryButtonStyle, width: "100%", padding: 16, fontSize: 17, background: urgente, color: "#1d0a02" }
const YA = ["Apagalo y no lo prendas para probar", "No lo pongas a cargar", "Sacale la funda y la bandeja del chip", "Secalo por fuera con un trapo", "Nada de arroz ni secador de pelo"]
const LIQUIDO = ["Agua de pileta", "Agua de mar", "Agua común", "Otra bebida"], CUANDO = ["Recién", "Hoy", "Hace más de un día"]
const Error = ({ children }) => children ? <p role="alert" style={{ color: "#ff8fa3", textAlign: "center" }}>{children}</p> : null
const Marco = ({ volver, children }) => <main style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "system-ui,'Segoe UI',sans-serif", padding: "28px 18px" }}><div style={{ maxWidth: 480, margin: "0 auto" }}><a href={volver} style={{ ...ghostButtonStyle, display: "inline-block", color: C.text, padding: "9px 16px", textDecoration: "none" }}>← Volver</a><h1 style={{ fontSize: 27, lineHeight: 1.15, margin: "18px 0 6px" }}>🚨 Guardia 24 horas para equipos mojados</h1>{children}</div></main>
const PrimerosPasos = () => <div style={{ border: `1px solid ${C.warn}`, borderRadius: 12, padding: 14, margin: "14px 0" }}><b>Hacé esto ya, mientras tanto:</b><ul style={{ margin: "8px 0 0", paddingLeft: 20, lineHeight: 1.7 }}>{YA.map(x => <li key={x}>{x}</li>)}</ul></div>

// Después del pago: lo que necesita el técnico para ir. También se lo puede decir por teléfono
function DatosRetiro({ codigo, onListo }) {
  const [f, setF] = useState({ direccion: "", marca: "", modelo: "", liquido: "", cuando: "", enciende: "" })
  const [error, setError] = useState("")
  const [ocupado, setOcupado] = useState(false)
  const poner = c => { setF(x => ({ ...x, ...c })); setError("") }
  const chips = (k, opciones, titulo) => <div role="group" aria-label={titulo}><b>{titulo}</b><div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>{opciones.map(o => <button key={o} type="button" aria-pressed={f[k] === o} onClick={() => poner({ [k]: f[k] === o ? "" : o })} style={{ ...ghostButtonStyle, color: C.text, padding: "10px 13px", ...(f[k] === o ? { borderColor: urgente, background: C.surface2 } : {}) }}>{o}</button>)}</div></div>
  async function mandar(e) {
    e.preventDefault(); setOcupado(true)
    const { data, error } = await completarGuardia({ codigo, direccion: f.direccion, marca: f.marca, modelo: f.modelo, detalle: [f.liquido, f.cuando && `Se mojó: ${f.cuando.toLowerCase()}`, f.enciende].filter(Boolean).join(" · ") })
    setOcupado(false)
    if (error || data?.error) return setError(data?.error || "No pudimos guardarlo. Decíselo al técnico por teléfono.")
    onListo()
  }
  return <form onSubmit={mandar} style={{ borderTop: `1px solid ${C.border}`, marginTop: 18, paddingTop: 16, display: "flex", flexDirection: "column", gap: 14 }}>
    <b style={{ fontSize: 17 }}>¿Dónde lo buscamos?</b>
    <FieldGroup label="Dirección de retiro"><input aria-label="Dirección de retiro" value={f.direccion} onChange={e => poner({ direccion: e.target.value })} style={grande} required minLength={6} maxLength={160} placeholder="Calle, número y timbre" autoComplete="street-address" /></FieldGroup>
    <div><b>¿Qué teléfono es?</b><div style={{ marginTop: 8 }}><BuscadorModelo marca={f.marca} modelo={f.modelo} onElegir={m => poner({ marca: m.marca, modelo: m.modelo })} /></div></div>
    {chips("liquido", LIQUIDO, "¿Con qué se mojó?")}{chips("cuando", CUANDO, "¿Cuándo?")}{chips("enciende", ["Todavía enciende", "Ya no enciende"], "¿Cómo está ahora?")}
    <Error>{error}</Error><button style={boton} disabled={ocupado}>{ocupado ? "Enviando..." : "Mandar al técnico"}</button>
  </form>
}

function Pedido({ codigo }) {
  const [g, setG] = useState(undefined)
  const [viendo, setViendo] = useState(new URLSearchParams(window.location.search).has("pago"))
  const cargar = () => verGuardia(codigo).then(({ data }) => { setG(data || null); return data })
  useEffect(() => {
    let vivo = true, n = 0
    // Al volver de Mercado Pago, espera unos segundos a que se acredite
    async function revisar() { const { data } = await verificarPago(codigo); if (!vivo) return; if (data?.pagado || ++n >= 6) { setViendo(false); return cargar() } setTimeout(revisar, 3000) }
    cargar(); if (viendo) revisar()
    return () => { vivo = false }
  }, [])
  if (g === undefined) return <Marco volver="/?inicio"><p>Cargando...</p></Marco>
  if (!g) return <Marco volver="/?guardia"><p>No encontramos este pedido.</p></Marco>
  const mensaje = `🚨 GUARDIA equipo mojado\n${g.nombre}${g.equipo && g.equipo !== "Modelo a confirmar" ? ` · ${g.equipo}` : ""}\n${g.completo ? leerEnvio(g.direccion)?.direccion : `Zona: ${leerEnvio(g.direccion)?.direccion}`}\n${g.pagado ? "Pagado con Mercado Pago" : "Mandé el comprobante"}: ${window.location.origin}/?g=${codigo}`
  return <Marco volver="/?inicio">
    {g.numero ? <div style={{ ...cardStyle, borderColor: urgente, marginTop: 14 }}>
      <div style={{ fontSize: 21, fontWeight: 800 }}>✅ {g.pagado ? "Pago acreditado" : "Recibimos tu comprobante"}</div>
      <p style={{ color: suave, margin: "6px 0 14px" }}>Comunicate ahora con el técnico de turno para coordinar el retiro.{g.viaje && ` Llegamos en unos ${g.viaje[0]} a ${g.viaje[1]} minutos desde que confirmamos el pago.`}{g.demora && ` ${g.demora}.`}</p>
      <a href={`tel:${g.numero.replace(/[^\d+]/g, "")}`} style={{ ...boton, display: "block", boxSizing: "border-box", textAlign: "center", textDecoration: "none", fontSize: 22 }}>📞 {g.numero}</a>
      <a href={waLink(g.numero, mensaje)} target="_blank" rel="noreferrer" style={{ ...ghostButtonStyle, display: "block", textAlign: "center", textDecoration: "none", color: "#25d366", borderColor: "#25d366", padding: 14, marginTop: 10 }}>📲 Escribir a la guardia</a>
      {!g.completo && <DatosRetiro codigo={codigo} onListo={cargar} />}
    </div> : viendo ? <div role="status" style={{ ...cardStyle, marginTop: 14 }}>🔎 Confirmando tu pago con Mercado Pago...</div>
      : g.estado === "Reservado" ? <div style={{ ...cardStyle, marginTop: 14 }}><b>Último paso: el pago</b><div style={{ color: suave, fontSize: 14 }}>🛵 {leerEnvio(g.direccion)?.direccion}</div><p style={{ marginBottom: 0 }}>Cuando registres el pago te mostramos el número directo del técnico de turno.{g.viaje && <> Llegamos en unos <b>{g.viaje[0]} a {g.viaje[1]} minutos</b>.</>}</p>
        <Pagar codigo={codigo} monto={g.precio} alias={g.alias} titular={g.titular} mp={g.mp} mandar={mandarPagoGuardia} onListo={cargar} concepto="el servicio" /></div>
      : <div style={{ ...cardStyle, marginTop: 14 }}><b>{{ Vencido: "⌛ Este pedido venció", Rechazado: "✋ No pudimos verificar el pago", Cumplido: "🙌 Ya tenemos tu equipo", Cancelado: "Pedido cancelado" }[g.estado] || g.estado}</b>{g.motivo && <p>{g.motivo}</p>}<a href={waLink(g.contacto || WHATSAPP, mensaje)} target="_blank" rel="noreferrer" style={{ color: "#25d366", display: "block", marginTop: 10 }}>Escribinos por WhatsApp</a></div>}
    {g.orden && <a href={`/?o=${g.orden}`} style={{ ...boton, display: "block", boxSizing: "border-box", textAlign: "center", textDecoration: "none", marginTop: 14 }}>📷 Ver mi orden y las fotos del retiro</a>}
    {["Reservado", "A confirmar", "Confirmado"].includes(g.estado) && <PrimerosPasos />}
    <details style={{ marginTop: 14, fontSize: 14 }}><summary style={{ cursor: "pointer" }}>Condiciones que aceptaste</summary><Condiciones texto={g.condiciones} style={{ lineHeight: 1.6, marginTop: 8 }} /></details>
    {["Reservado", "A confirmar", "Confirmado"].includes(g.estado) && <a href={`/?arrepentimiento=${codigo}`} style={{ display: "block", textAlign: "center", color: suave, fontSize: 13, padding: 16 }}>BOTÓN DE ARREPENTIMIENTO</a>}
  </Marco>
}

export function Guardia({ codigo: inicial }) {
  const [codigo, setCodigo] = useState(inicial)
  const [op, setOp] = useState(undefined)
  const [f, setF] = useState({ nombre: "", telefono: "", zona: "", acepta: false })
  const [error, setError] = useState("")
  const [ocupado, setOcupado] = useState(false)
  const poner = c => { setF(x => ({ ...x, ...c })); setError("") }
  useEffect(() => { if (!codigo) opcionesGuardia().then(({ data }) => { setOp(data || null) }) }, [])
  async function pedir(e) {
    e.preventDefault(); setOcupado(true); setError("")
    const { data, error } = await pedirGuardia({ ...f, partido: f.zona.split("|")[0], localidad: f.zona.split("|")[1] })
    setOcupado(false)
    if (error || data?.error) return setError(data?.error || "No pudimos enviarlo. Probá de nuevo.")
    window.history.replaceState(null, "", `/?g=${data.codigo}`); setCodigo(data.codigo); window.scrollTo(0, 0)
  }
  if (codigo) return <Pedido codigo={codigo} />
  if (op === undefined) return <Marco volver="/?inicio"><p>Cargando...</p></Marco>
  const wa = waLink(op?.telefono || WHATSAPP, "Hola! Se me mojó el teléfono y necesito ayuda.")
  if (!op?.activa) return <Marco volver="/?inicio"><p>En este momento la guardia no está disponible.</p><PrimerosPasos /><a href={`/?turno&s=${encodeURIComponent("Limpieza química")}`} style={{ ...boton, display: "block", boxSizing: "border-box", textAlign: "center", textDecoration: "none" }}>Sacar turno para equipo mojado</a><a href={wa} target="_blank" rel="noreferrer" style={{ display: "block", textAlign: "center", color: "#25d366", padding: 14 }}>Escribinos por WhatsApp</a></Marco>
  const zonas = op.zonas || [], partidos = [...new Set(zonas.map(z => z.partido))], zona = zonas.find(z => `${z.partido}|${z.localidad}` === f.zona)
  return <Marco volver="/?inicio">
    <p style={{ color: suave, margin: 0 }}>Pagás, te mostramos el número directo del técnico y lo pasamos a buscar.</p>
    <PrimerosPasos />
    <form onSubmit={pedir} style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: 14 }}>
      <FieldGroup label="Nombre y apellido"><input aria-label="Nombre y apellido" value={f.nombre} onChange={e => poner({ nombre: e.target.value })} style={grande} required minLength={3} autoComplete="name" /></FieldGroup>
      <FieldGroup label="Un celular que funcione, con código de área"><input aria-label="Celular" type="tel" value={f.telefono} onChange={e => poner({ telefono: e.target.value })} style={grande} required placeholder="11 2345 6789" /></FieldGroup>
      <FieldGroup label="Localidad o barrio"><select aria-label="Localidad" value={f.zona} onChange={e => poner({ zona: e.target.value })} style={grande} required><option value="">Elegí tu zona</option>{partidos.map(p => <optgroup key={p} label={p === "CABA" ? "Ciudad de Buenos Aires" : p}>{zonas.filter(z => z.partido === p).map(z => <option key={z.localidad} value={`${p}|${z.localidad}`}>{z.localidad}</option>)}</optgroup>)}</select></FieldGroup>
      {zona && <div role="status" style={{ background: C.surface2, borderRadius: 10, padding: 12, marginTop: -4 }}>🛵 Llegamos en unos <b>{zona.viaje[0]} a {zona.viaje[1]} minutos</b> desde que confirmamos el pago.<div style={{ fontSize: 13, color: suave }}>Incluye {op.salida} minutos para organizar la salida. Puede variar por el tránsito.</div></div>}
      <div style={{ fontSize: 13, color: suave, marginTop: -8 }}>¿No está tu zona? <a href={wa} target="_blank" rel="noreferrer" style={{ color: "#25d366" }}>Consultanos antes de pagar</a>.</div>
      <div style={{ border: `1px solid ${urgente}`, borderRadius: 12, padding: 14 }}><div style={{ fontSize: 15 }}>Costo fijo: <b style={{ fontSize: 26 }}>{fmtMoney(op.precio)}</b></div>{op.demora && <div>{op.demora}.</div>}<div style={{ fontSize: 14, color: suave }}>Pagás {op.mp ? "con tarjeta de débito o crédito, dinero en Mercado Pago o transferencia" : "por transferencia"}.</div><Condiciones texto={op.condiciones} style={{ lineHeight: 1.65, marginTop: 8 }} /></div>
      <label style={{ display: "flex", gap: 10, alignItems: "flex-start", cursor: "pointer", fontWeight: 700 }}><input type="checkbox" checked={f.acepta} onChange={e => poner({ acepta: e.target.checked })} style={{ marginTop: 4 }} required /> Leí las condiciones. Entiendo que pago la apertura y la limpieza química, y que el equipo puede no volver a funcionar</label>
      {op.cuit && <div style={{ fontSize: 13, color: suave }}>Presta el servicio: {[op.titular_legal || "Microfix", `CUIT ${op.cuit}`, op.direccion].filter(Boolean).join(", ")}</div>}
      <Error>{error}</Error>
      <button style={boton} disabled={ocupado}>{ocupado ? "Enviando..." : `Ir a pagar ${fmtMoney(op.precio)}`}</button>
    </form>
  </Marco>
}
