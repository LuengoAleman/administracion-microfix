import { Logo, useEmpresa } from "../components/common/Logo.jsx"
import { Rapidez } from "../components/turnos/Rapidez.jsx"
import { Cuenta } from "../components/turnos/Cuenta.jsx"
import { Bienvenida } from "../components/turnos/Bienvenida.jsx"
import { cuentas } from "../logic/express.js"
import { Condiciones } from "../components/common/Condiciones.jsx"
import { useEffect, useMemo, useState } from "react"
import { Solucion } from "../components/turnos/Solucion.jsx"
import { armarEnvio, ENVIOS, leerEnvio } from "../logic/envios.js"
import { AVISO_FOTOS } from "../logic/viajes.js"
import { sinTiempoFijo, ventaDe } from "../logic/precios.js"
import { Pagar } from "../components/turnos/Pagar.jsx"
import { verificarPago } from "../services/guardiaService.js"
import { QueTelefono } from "../components/turnos/QueTelefono.jsx"
import { WHATSAPP } from "../config/catalogs.js"
import { SIN_MODELO } from "../logic/compras.js"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { cancelarTurno, mandarComprobante, completarTurno, cuposExpress, entregasEnvio, opcionesTurno, retirosEnvio, solicitarRegistro, precioTurno, reservarTurno, turnosLibres, verTurno } from "../services/turnosService.js"
import { C, cardStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { diaDe, fmtFranja, fmtMoney, fmtTurno, horaDe, waLink } from "../utils/formatters.js"
import "../styles/global.css"

const grande = { ...inputStyle, fontSize: 16, padding: 13 }
const boton = { ...primaryButtonStyle, width: "100%", padding: 15, fontSize: 16 }
const suave = "var(--c-sub,#a3a9bf)"
const franja = si => ({ ...ghostButtonStyle, textAlign: "left", padding: 13, fontSize: 15, color: C.text, ...(si ? { borderColor: C.accent, background: C.surface2, fontWeight: 800 } : {}) })
const Error = ({ children }) => children ? <p role="alert" style={{ color: "#ff8fa3", textAlign: "center" }}>{children}</p> : null
const Marco = ({ titulo, volver, children }) => { const empresa = useEmpresa(); return <main style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "system-ui,'Segoe UI',sans-serif", padding: "28px 18px" }}><div style={{ maxWidth: 480, margin: "0 auto" }}>
  {volver && <button type="button" onClick={volver} style={{ ...ghostButtonStyle, color: C.text, padding: "9px 16px" }}>← Volver</button>}
  <Logo empresa={empresa} alto={52} style={{ margin: "0 auto 14px" }} />
  <h1 style={{ fontSize: 23, textAlign: "center", margin: "0 0 18px" }}>{titulo}</h1>{children}</div></main> }

const Paso = ({ n, children }) => <div style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 800, fontSize: 17 }}><span style={{ background: C.accent, color: C.bg, borderRadius: "50%", width: 26, height: 26, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0 }}>{n}</span>{children}</div>

function Turno({ codigo, aviso }) {
  const empresa = useEmpresa()
  const [t, setT] = useState(undefined)
  const [viendo, setViendo] = useState(new URLSearchParams(window.location.search).has("pago"))
  const cargar = () => verTurno(codigo).then(({ data }) => setT(data || null))
  useEffect(() => {
    let vivo = true, n = 0
    async function revisar() { const { data } = await verificarPago(codigo); if (!vivo) return; if (data?.pagado || ++n >= 6) { setViendo(false); return cargar() } setTimeout(revisar, 3000) }
    cargar(); if (viendo) revisar()
    return () => { vivo = false }
  }, [])
  if (t === undefined) return <Marco titulo="Tu turno"><p style={{ textAlign: "center" }}>Cargando...</p></Marco>
  if (!t) return <Marco titulo="Tu turno"><p style={{ textAlign: "center" }}>No encontramos este turno.</p></Marco>
  const V = { Reservado: ["⏳", "Falta la seña", `Te guardamos el horario hasta las ${horaDe(t.vence)} h.`], "A confirmar": ["👀", t.sena > 0 ? "Recibimos tu seña" : "Recibimos tu pedido", "Lo revisamos y te confirmamos por WhatsApp. Tu horario queda guardado."], Confirmado: ["✅", "¡Turno confirmado!", leerEnvio(t.retiro)?.retiro ? "Pasamos a buscar el equipo. Tenelo cargado, si enciende." : "Te esperamos. Traé el equipo cargado, si enciende."], Rechazado: ["✋", "No pudimos confirmar el turno", t.motivo || "Escribinos y lo resolvemos."], Cancelado: ["🗑️", "Turno cancelado", ""], Vencido: ["⌛", "Se venció la reserva", "No llegó la seña a tiempo. Podés pedir otro turno."], Cumplido: ["🙌", "Ya recibimos tu equipo", ""], "No vino": ["📅", "El turno pasó", "Podés pedir uno nuevo."] }[t.estado]
  return <Marco titulo={t.estado === "Confirmado" ? "Tu lugar está reservado" : "Tu turno"} volver={() => { window.location.href = "/?turno" }}><div style={{ ...cardStyle, borderColor: t.estado === "Confirmado" ? C.accent : C.border }}>
    <div style={{ fontSize: 21, fontWeight: 800 }}>{V[0]} {V[1]}</div><div style={{ color: suave, margin: "4px 0 14px" }}>{V[2]}</div>
    <div style={{ fontSize: 17, fontWeight: 700, color: C.accent }}>{t.retira_desde ? `📤 Lo buscamos: ${fmtFranja(t.retira_desde, t.retira_hasta)}` : fmtTurno(t.inicio)}</div>{t.entrega_desde && <div style={{ fontWeight: 700 }}>📥 Te lo llevamos: {fmtFranja(t.entrega_desde, t.entrega_hasta)}</div>}
    <div>{t.servicio} · {t.equipo}</div>{t.precio_inicial > 0 && <div style={{ fontSize: 14 }}>Total aproximado, todo incluido: <b>{fmtMoney(Number(t.precio_inicial) + Number(t.express_costo || 0))}</b>{t.sena > 0 && ` · seña ${fmtMoney(t.sena)}`}</div>}<div style={{ color: suave, fontSize: 13 }}>{t.retira_desde ? "Tené el equipo a mano y apagado" : `Lleva unos ${t.minutos} minutos`}{t.direccion && ` · ${t.direccion}`}</div>
    {t.express && <div style={{ color: "#ffb347", fontWeight: 800, marginTop: 4 }}>⚡ Express{Number(t.express_costo) > 0 && ` · ${fmtMoney(t.express_costo)}`}: tu equipo pasa primero</div>}
    {t.retiro && t.completo && <div style={{ fontSize: 14, marginTop: 8 }}>🛵 {leerEnvio(t.retiro).que}: <b>{leerEnvio(t.retiro).direccion}</b><div style={{ color: suave, fontSize: 13 }}>Sin costo hasta {Number(t.retiro_km)} km. Si es más lejos, te avisamos el costo antes de ir.</div></div>}
    {viendo ? <p role="status">🔎 Confirmando tu pago con Mercado Pago...</p> : t.estado === "Reservado" && <Pagar codigo={codigo} monto={t.sena} alias={t.alias} titular={t.titular} link={empresa?.link_sena} mp={t.mp} mandar={mandarComprobante} onListo={cargar} />}
    {["A confirmar", "Confirmado"].includes(t.estado) && <Bienvenida codigo={codigo} t={t} telefono={t.telefono || WHATSAPP} onListo={cargar} />}
    {t.pagado && <p style={{ color: C.accent, fontWeight: 700 }}>✓ Seña pagada con Mercado Pago</p>}
    {t.orden ? <a href={`/?o=${t.orden}`} style={{ ...primaryButtonStyle, display: "block", textAlign: "center", textDecoration: "none", padding: 14, marginTop: 14 }}>{t.traslado?.estado === "Por aceptar" ? "📷 Ver las fotos y aceptar el retiro" : "Ver mi orden"}</a> : t.traslado?.estado === "En camino" && <p style={{ fontWeight: 700, color: C.accent }}>🛵 {t.traslado.mensajero || "El mensajero"} va en camino</p>}
    {t.condiciones && <details style={{ marginTop: 14, fontSize: 14 }}><summary style={{ cursor: "pointer" }}>Condiciones que aceptaste</summary><Condiciones texto={t.condiciones} style={{ marginTop: 8 }} /></details>}
    {["Reservado", "A confirmar", "Confirmado"].includes(t.estado) && <a href={`/?arrepentimiento=${codigo}`} style={{ display: "block", textAlign: "center", color: "var(--c-sub,#a3a9bf)", fontSize: 13, padding: 16 }}>BOTÓN DE ARREPENTIMIENTO</a>}
    <Error>{aviso}</Error>
    <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
      <a href={waLink(t.telefono || WHATSAPP, `Hola! Consulto por mi turno: ${window.location.href}`)} style={{ ...ghostButtonStyle, color: "#25d366", borderColor: "#25d366", textDecoration: "none" }}>📲 Escribinos</a>
      {["Reservado", "A confirmar", "Confirmado"].includes(t.estado) && <button style={ghostButtonStyle} onClick={async () => { if (confirm("¿Cancelar el turno?")) { await cancelarTurno(codigo); cargar() } }}>Cancelar turno</button>}
      {["Vencido", "Cancelado", "Rechazado", "No vino"].includes(t.estado) && <a href="/?turno" style={{ ...primaryButtonStyle, textDecoration: "none" }}>Pedir otro turno</a>}
    </div>
  </div></Marco>
}

const detalleDe = f => [f.sintomas.join(", "), f.detalle.trim(), f.mejor ? "Calidad superior" : "", f.actual ? "Es el teléfono que usa" : "", f.actual && f.contacto.trim() && `Otro contacto: ${f.contacto.trim()}`].filter(Boolean).join(" · ")
const SIN_REGISTRO = /validar tus datos/
// Quien todavía no es cliente se registra acá; el local lo confirma y le guarda el turno
function PedirRegistro({ f, s, monto, telefono }) {
  const [nombre, setNombre] = useState("")
  const [estado, setEstado] = useState({})
  async function registrar() {
    if (nombre.trim().length < 3) return setEstado({ error: "Escribí tu nombre y apellido." })
    setEstado({ ocupado: true })
    const { data, error } = await solicitarRegistro({ nombre, dni: f.dni, telefono: f.telefono, servicio: f.servicio, marca: f.marca, modelo: f.modelo, inicio: f.inicio, envio: f.envio, express: f.express, direccion: f.direccion, retira_desde: f.retira_desde, entrega_desde: f.entrega_desde, retiro: armarEnvio(f.envio, f.direccion), detalle: detalleDe(f) })
    setEstado(error || data?.error ? { error: data?.error || "No pudimos enviarlo. Escribinos por WhatsApp." } : { listo: true })
  }
  const texto = ["Hola! Quiero registrarme para pedir un turno.", `Nombre: ${nombre.trim()}`, `DNI: ${f.dni}`, `Celular: ${f.telefono}`, `Equipo: ${[f.marca, f.modelo].filter(Boolean).join(" ")}`, `Servicio: ${s.nombre}${f.mejor ? " (calidad superior)" : ""}`, ...(monto > 0 ? [`Valor aproximado que vi: ${fmtMoney(monto)}`] : []), f.retira_desde ? `Retiro: ${fmtTurno(f.retira_desde)}` : `Horario que me sirve: ${fmtTurno(f.inicio)}`, ...(armarEnvio(f.envio, f.direccion) ? [armarEnvio(f.envio, f.direccion)] : []), "", `¿Me pasan los datos para abonar la seña${s.sena > 0 ? ` de ${fmtMoney(s.sena)}` : ""} y que me asignen el turno?`].join("\n")
  if (estado.listo) return <div role="status" style={{ border: `1px solid ${C.accent}`, borderRadius: 12, padding: 16 }}><b style={{ fontSize: 18 }}>✅ Recibimos tu registro</b><p style={{ lineHeight: 1.5, margin: "8px 0 14px" }}>Lo revisamos y te escribimos al {f.telefono} con el link para abonar la seña y confirmar el turno. El horario queda tuyo cuando te confirmamos.</p><a href={waLink(telefono, texto)} target="_blank" rel="noreferrer" style={{ ...ghostButtonStyle, display: "block", textAlign: "center", textDecoration: "none", color: "#25d366", borderColor: "#25d366", padding: 13 }}>📲 Escribirles ahora</a></div>
  return <div role="alert" style={{ border: `1px solid ${C.accent}`, borderRadius: 12, padding: 14 }}>
    <b style={{ fontSize: 17 }}>¿Primera vez con nosotros?</b>
    <p style={{ margin: "6px 0 12px", lineHeight: 1.5 }}>No encontramos ese DNI con ese celular. Registrate: te confirmamos por WhatsApp, abonás la seña y el turno queda asignado.</p>
    <FieldGroup label="Tu nombre y apellido"><input aria-label="Tu nombre y apellido" value={nombre} maxLength={80} onChange={e => setNombre(e.target.value)} style={grande} /></FieldGroup>
    <Error>{estado.error}</Error><button type="button" style={{ ...boton, marginTop: 12 }} disabled={estado.ocupado} onClick={registrar}>{estado.ocupado ? "Enviando..." : "Registrarme y pedir el turno"}</button><a href={waLink(telefono, texto)} target="_blank" rel="noreferrer" style={{ display: "block", textAlign: "center", color: "#25d366", padding: 12 }}>Prefiero hacerlo por WhatsApp</a>
    <p style={{ fontSize: 13, color: suave, margin: "10px 0 0" }}>¿Ya sos cliente? Revisá que el DNI y el celular sean los que nos dejaste.</p>
  </div>
}

// Página pública de turnos, sin usuario ni contraseña
export function PedirTurno({ codigo: inicial }) {
  const [codigo, setCodigo] = useState(inicial)
  const [op, setOp] = useState(undefined)
  const [paso, setPaso] = useState(0)
  const [f, setF] = useState({ servicio: "", marca: "", modelo: "", detalle: "", actual: null, contacto: "", sintomas: [], envio: "", direccion: "", retira_desde: "", entrega_desde: "", mejor: false, express: false, inicio: "", nombre: "", dni: "", telefono: "", acepta: false })
  const [fotos, setFotos] = useState({})
  const [aviso, setAviso] = useState("")
  const faltaFoto = f.modelo === SIN_MODELO && !fotos.dorso
  const [valor, setValor] = useState(null)
  const [libres, setLibres] = useState(null)
  const [retiros, setRetiros] = useState(null)
  const [entregas, setEntregas] = useState([])
  const [dia, setDia] = useState("")
  const [cupos, setCupos] = useState({})
  const [error, setError] = useState("")
  const [ocupado, setOcupado] = useState(false)
  // Si la falla no deja usar el teléfono, no se ofrece "el que uso ahora"
  const elegirServicio = x => { setF(v => ({ ...v, servicio: x.id, sintomas: v.servicio === x.id ? v.sintomas : [], actual: ventaDe(x).enUso ? (v.servicio && !v.modelo ? null : v.actual) : false })); setError("") }
  const poner = c => { setF(x => ({ ...x, ...c })); setError("") }
  useEffect(() => { if (!codigo) opcionesTurno().then(({ data }) => { setOp(data || null); const pedido = new URLSearchParams(window.location.search).get("s"), x = pedido && data?.servicios?.find(y => y.tipo === pedido); if (x) elegirServicio(x) }) }, [])
  // El botón atrás del celular vuelve un paso, sin perder lo cargado
  const avanzar = n => { window.history.pushState({ paso: n }, ""); setPaso(n) }
  useEffect(() => {
    const atras = e => window.location.search.includes("turno") ? setPaso(e.state?.paso || 0) : window.location.reload()
    window.addEventListener("popstate", atras); return () => window.removeEventListener("popstate", atras)
  }, [])
  const s = op?.servicios?.find(x => x.id === f.servicio)
  useEffect(() => {
    let vivo = true; setValor(null); setF(x => x.mejor ? { ...x, mejor: false } : x)
    if (f.servicio && f.modelo) precioTurno(f.servicio, f.marca, f.modelo).then(({ data }) => vivo && setValor(data || {}))
    return () => { vivo = false }
  }, [f.servicio, f.marca, f.modelo])
  const conRetiro = ["ambos", "retiro"].includes(f.envio), conEntrega = ["ambos", "entrega"].includes(f.envio), coordinar = sinTiempoFijo(s)
  const elegirEnvio = k => { setEntregas([]); poner({ envio: k, inicio: "", retira_desde: "", entrega_desde: "" }) }
  const elegirRetiro = r => { setEntregas(r.entregas); poner({ retira_desde: r.desde, inicio: r.inicio, entrega_desde: coordinar ? "" : r.entregas[0]?.desde || "" }) }
  async function elegirHora(l) {
    poner({ inicio: l.inicio, entrega_desde: "" }); setEntregas([])
    if (f.envio !== "entrega" || coordinar) return
    const { data } = await entregasEnvio(new Date(l.inicio).getTime() + l.minutos * 60000)
    setEntregas(data || []); setF(x => x.inicio === l.inicio ? { ...x, entrega_desde: data?.[0]?.desde || "" } : x)
  }
  const horarioListo = f.inicio && (!conRetiro || f.retira_desde) && (!conEntrega || coordinar || f.entrega_desde)
  const monto = (f.mejor && valor?.mejor) || valor?.precio
  const lugares = f.inicio ? cupos[diaDe(f.inicio)] || 0 : 0, express = f.express && lugares > 0
  const x = cuentas({ precio: monto, express, op, senaFija: s?.sena })
  const dias = useMemo(() => [...new Set((libres || []).map(l => diaDe(l.inicio)))], [libres])
  async function verHorarios() {
    if (paso === 0) avanzar(1); setLibres(null); setDia(""); setRetiros(null); poner({ inicio: "", retira_desde: "", entrega_desde: "" })
    if (op.express) cuposExpress().then(({ data }) => setCupos(data || {}))
    if (op.retiro_km > 0) retirosEnvio(f.servicio, f.marca, f.modelo).then(({ data }) => setRetiros(data || []))
    const { data, error } = await turnosLibres(f.servicio, f.marca, f.modelo)
    if (error) setError("No pudimos ver los horarios. Probá de nuevo.")
    setLibres(data || []); if (data?.length) setDia(diaDe(data[0].inicio))
  }
  async function reservar(e) {
    e.preventDefault(); setOcupado(true); setError("")
    const { data, error } = await reservarTurno({ ...f, express, detalle: detalleDe(f) })
    if (error || data?.error) { setOcupado(false); return setError(data?.error || "No pudimos reservar. Probá de nuevo.") }
    if (fotos.frente || fotos.dorso) { const r = await completarTurno(data.codigo, fotos).catch(() => ({ sinFotos: true })); if (r.sinFotos) setAviso("No llegaron todas las fotos. Mandanoslas por WhatsApp.") }
    setOcupado(false)
    window.history.replaceState(null, "", `/?t=${data.codigo}`); setCodigo(data.codigo)
  }
  if (codigo) return <Turno codigo={codigo} aviso={aviso} />
  if (op === undefined) return <Marco titulo="Pedí tu turno"><p style={{ textAlign: "center" }}>Cargando...</p></Marco>
  if (!op?.servicios.length) return <Marco titulo="Pedí tu turno"><p style={{ textAlign: "center" }}>Por ahora no estamos tomando turnos por acá. Escribinos.</p></Marco>
  return <Marco titulo="Pedí tu turno" volver={paso > 0 ? () => window.history.back() : () => { window.location.href = "/?inicio" }}>
    {paso === 0 && <div style={cardStyle}>
      <Paso n={1}>¿Qué le pasa a tu teléfono?</Paso>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, margin: "10px 0 18px" }}>{op.servicios.map(x => <button key={x.id} aria-pressed={f.servicio === x.id} onClick={() => elegirServicio(x)} style={{ ...ghostButtonStyle, textAlign: "left", color: C.text, padding: 13, fontSize: 15, ...(f.servicio === x.id ? { borderColor: C.accent, background: C.surface2 } : {}) }}><div style={{ display: "flex", gap: 12, alignItems: "center" }}><span style={{ fontSize: 24 }}>{ventaDe(x).icono}</span><span><b>{ventaDe(x).problema}</b><span style={{ display: "block", fontSize: 13, color: suave }}>{ventaDe(x).solucion}</span></span></div></button>)}</div>
      {s?.tipo === "Limpieza química" && <a href="/?guardia" style={{ display: "block", border: "1px solid var(--c-accent2,#ff6b35)", borderRadius: 10, padding: 13, margin: "-8px 0 18px", color: C.text, textDecoration: "none" }}><b style={{ color: "#ff8a5c" }}>🚨 ¿Es urgente?</b> Pedí la guardia 24 horas con retiro a domicilio</a>}
      <Paso n={2}>¿Qué teléfono es?</Paso><QueTelefono f={f} poner={poner} fotos={fotos} setFotos={setFotos} enUso={!s || !!ventaDe(s).enUso} /><div style={{ height: 12 }} />
      {s && ventaDe(s).opciones.length > 0 && <div role="group" aria-label={ventaDe(s).pregunta} style={{ marginBottom: 14 }}><b>{ventaDe(s).pregunta}</b><div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>{ventaDe(s).opciones.map(o => { const si = f.sintomas.includes(o); return <button key={o} type="button" aria-pressed={si} onClick={() => poner({ sintomas: si ? f.sintomas.filter(y => y !== o) : [...f.sintomas, o] })} style={{ ...ghostButtonStyle, color: C.text, padding: "10px 13px", ...(si ? { borderColor: C.accent, background: C.surface2 } : {}) }}>{o}</button> })}</div>{f.sintomas.includes("Está hinchada") && <p role="alert" style={{ color: C.warn, fontSize: 14 }}>⚠️ No la cargues, no la aprietes y no la pinches. Traela cuanto antes.</p>}</div>}
      <FieldGroup label="¿Algo más? (opcional)"><input aria-label="Detalle" value={f.detalle} maxLength={300} onChange={e => poner({ detalle: e.target.value })} style={grande} placeholder={s ? ventaDe(s).ejemplo : "Contanos qué le pasa"} /></FieldGroup>
      {s && f.modelo && <Solucion s={s} f={f} valor={valor} poner={poner} />}
      <button style={{ ...boton, marginTop: 16, opacity: s && f.modelo && !faltaFoto ? 1 : .5 }} disabled={!s || !f.modelo || faltaFoto} onClick={verHorarios}>Elegir mi horario</button>
    </div>}
    {paso === 1 && <div style={cardStyle}>
      {!libres ? <p>Buscando horarios...</p> : !dias.length ? <p>{error || "No quedan horarios libres por ahora. Escribinos."}</p> : <>
        <p style={{ marginTop: 0 }}>{s.nombre}{f.modelo !== SIN_MODELO && ` para ${f.marca} ${f.modelo}`}: {coordinar ? "primero lo revisamos y te pasamos el presupuesto." : <>lleva unos <b>{libres[0].minutos} minutos</b>.</>}</p>
        {op.retiro_km > 0 && <fieldset style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 12, margin: "0 0 16px" }}><legend style={{ padding: "0 6px", fontWeight: 700 }}>¿Cómo viaja tu teléfono?</legend>
          <label style={{ display: "flex", gap: 10, padding: "6px 0", cursor: "pointer" }}><input type="radio" name="entrega" checked={!f.envio} onChange={() => elegirEnvio("")} /> 🏪 Lo llevo y lo retiro en el local</label>
          {Object.entries(ENVIOS).map(([k, [texto]]) => <label key={k} style={{ display: "flex", gap: 10, padding: "6px 0", cursor: "pointer" }}><input type="radio" name="entrega" checked={f.envio === k} onChange={() => elegirEnvio(k)} /> {texto}</label>)}
          <div style={{ fontSize: 13, color: suave, marginTop: 4 }}><b style={{ color: C.accent }}>Retiro y entrega sin cargo hasta {Number(op.retiro_km)} km{op.envio_desde && ` de ${op.envio_desde}`}.</b> Más lejos, te confirmamos el costo antes.</div>{f.envio && <div style={{ background: C.surface2, borderRadius: 8, padding: 10, marginTop: 10, fontSize: 14, lineHeight: 1.5 }}>📷 <b>Tu teléfono viaja con fotos.</b> {AVISO_FOTOS}</div>}</fieldset>}
        {conRetiro ? <><b>¿Cuándo lo pasamos a buscar?</b>{!retiros ? <p>Buscando franjas...</p> : !retiros.length ? <p>No quedan retiros disponibles. Podés traerlo al local.</p> : <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>{retiros.slice(0, 8).map(r => <button key={r.desde} type="button" data-retiro aria-pressed={f.retira_desde === r.desde} onClick={() => elegirRetiro(r)} style={franja(f.retira_desde === r.desde)}>{horaDe(r.desde) < "12:00" ? "🌅" : "🌙"} {fmtFranja(r.desde, r.hasta)}</button>)}</div>}</> : <><b>{f.envio === "entrega" ? "¿Cuándo lo traés?" : "¿Cuándo venís?"}</b><div style={{ height: 8 }} />
        <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 8 }}>{dias.map(d => <button key={d} aria-pressed={d === dia} onClick={() => { setDia(d); poner({ inicio: "" }) }} style={{ ...ghostButtonStyle, flexShrink: 0, color: C.text, ...(d === dia ? { borderColor: C.accent, background: C.surface2 } : {}) }}>{new Date(`${d}T12:00:00`).toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" })}</button>)}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(80px,1fr))", gap: 8, marginTop: 10 }}>{libres.filter(l => diaDe(l.inicio) === dia).map(l => <button key={l.inicio} data-hora aria-pressed={f.inicio === l.inicio} onClick={() => elegirHora(l)} style={{ ...ghostButtonStyle, padding: 12, fontSize: 15, color: C.text, ...(f.inicio === l.inicio ? { background: C.accent, color: C.bg, fontWeight: 800 } : {}) }}>{horaDe(l.inicio)}</button>)}</div>
        </>}
        {f.inicio && conEntrega && (coordinar ? <p style={{ fontSize: 14, color: suave }}>Cuando sepamos qué tiene, coordinamos con vos la entrega.</p> : entregas.length > 0 && <div style={{ marginTop: 16 }}><b>¿Cuándo te lo llevamos?</b><div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>{entregas.map(e => <button key={e.desde} type="button" data-entrega aria-pressed={f.entrega_desde === e.desde} onClick={() => poner({ entrega_desde: e.desde })} style={franja(f.entrega_desde === e.desde)}>{horaDe(e.desde) < "12:00" ? "🌅" : "🌙"} {fmtFranja(e.desde, e.hasta)}</button>)}</div><p style={{ fontSize: 13, color: suave }}>Si el repuesto se demora o aparece otra falla, te avisamos y cambiamos la entrega.</p></div>)}
        {horarioListo && <Rapidez f={{ ...f, express }} op={op} precio={monto} libres={lugares} inicio={f.inicio} poner={poner} />}
        <button style={{ ...boton, marginTop: 16, opacity: horarioListo ? 1 : .5 }} disabled={!horarioListo} onClick={() => avanzar(2)}>Seguir</button></>}
      <button style={{ ...ghostButtonStyle, width: "100%", marginTop: 8 }} onClick={() => window.history.back()}>Volver</button>
    </div>}
    {paso === 2 && <form onSubmit={reservar} style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ background: C.surface2, borderRadius: 10, padding: 14 }}><div style={{ fontWeight: 800, fontSize: 17, color: C.accent }}>{conRetiro ? `📤 Lo buscamos el ${fmtFranja(f.retira_desde, retiros.find(r => r.desde === f.retira_desde)?.hasta).toLowerCase()}` : fmtTurno(f.inicio)}</div>{f.entrega_desde && <div style={{ fontWeight: 700 }}>📥 Te lo llevamos el {fmtFranja(f.entrega_desde, entregas.find(e => e.desde === f.entrega_desde)?.hasta).toLowerCase()}</div>}<div style={{ marginTop: 4 }}>{s.nombre}{f.modelo !== SIN_MODELO && ` · ${f.marca} ${f.modelo}`}{f.mejor && " · calidad superior"}{express && <b style={{ color: "#ffb347" }}> · ⚡ Express</b>}</div><div style={{ fontSize: 14, color: suave }}>{sinTiempoFijo(s) ? "Te pasamos el presupuesto antes de reparar" : "Repuesto, colocación y garantía incluidos"}</div><Cuenta x={x} envio={f.envio} op={op} /></div>
      {op.solo_registrados ? <div style={{ fontSize: 13, color: suave }}>Usá el DNI y el celular con los que ya te atendimos.</div> : <FieldGroup label="Nombre y apellido"><input aria-label="Nombre y apellido" value={f.nombre} onChange={e => poner({ nombre: e.target.value })} style={grande} required /></FieldGroup>}
      <FieldGroup label="DNI"><input aria-label="DNI" inputMode="numeric" value={f.dni} onChange={e => poner({ dni: e.target.value })} style={grande} required /></FieldGroup>
      <FieldGroup label="Celular, con código de área"><input aria-label="Celular" type="tel" value={f.telefono} onChange={e => poner({ telefono: e.target.value })} style={grande} placeholder="11 2345 6789" required /></FieldGroup>
      {s.condiciones && <div style={{ background: C.surface2, borderRadius: 10, padding: 14 }}><b>Antes de reservar, tené en cuenta:</b><Condiciones texto={s.condiciones} style={{ lineHeight: 1.7 }} /></div>}
      <label style={{ display: "flex", gap: 10, alignItems: "flex-start", cursor: "pointer" }}><input type="checkbox" checked={f.acepta} onChange={e => poner({ acepta: e.target.checked })} style={{ marginTop: 4 }} required /> Leí las condiciones y estoy de acuerdo</label>
      {SIN_REGISTRO.test(error) ? <PedirRegistro f={{ ...f, express }} s={{ ...s, sena: x.sena }} monto={monto} telefono={op.telefono || WHATSAPP} /> : <Error>{error}</Error>}
      <button style={SIN_REGISTRO.test(error) ? { ...ghostButtonStyle, padding: 13 } : boton} disabled={ocupado}>{ocupado ? "Reservando..." : SIN_REGISTRO.test(error) ? "Corregí mis datos: probar de nuevo" : x.sena > 0 ? `Pagar la seña de ${fmtMoney(x.sena)}` : "Confirmar mi turno"}</button>
      {x.sena > 0 && !SIN_REGISTRO.test(error) && <div style={{ textAlign: "center", fontSize: 14, color: suave }}>⏳ Te guardamos este horario {op.minutos_espera} minutos mientras pagás.</div>}
      <button type="button" style={ghostButtonStyle} onClick={() => { window.history.back(); verHorarios() }}>Cambiar horario</button>
    </form>}
  </Marco>
}
