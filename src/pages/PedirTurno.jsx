import { useEffect, useMemo, useRef, useState } from "react"
import { Solucion } from "../components/turnos/Solucion.jsx"
import { armarEnvio, ENVIOS, leerEnvio } from "../logic/envios.js"
import { ventaDe } from "../logic/precios.js"
import { QueTelefono } from "../components/turnos/QueTelefono.jsx"
import { WHATSAPP } from "../config/catalogs.js"
import { SIN_MODELO } from "../logic/compras.js"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { cancelarTurno, mandarComprobante, completarTurno, opcionesTurno, solicitarRegistro, precioTurno, reservarTurno, turnosLibres, verTurno } from "../services/turnosService.js"
import { C, cardStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { diaDe, fmtMoney, fmtTurno, horaDe, waLink } from "../utils/formatters.js"
import { achicar } from "../utils/imagen.js"
import "../styles/global.css"

const grande = { ...inputStyle, fontSize: 16, padding: 13 }
const boton = { ...primaryButtonStyle, width: "100%", padding: 15, fontSize: 16 }
const suave = "#a3a9bf"
const Error = ({ children }) => children ? <p role="alert" style={{ color: "#ff8fa3", textAlign: "center" }}>{children}</p> : null
const Marco = ({ titulo, volver, children }) => <main style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "system-ui,'Segoe UI',sans-serif", padding: "28px 18px" }}><div style={{ maxWidth: 480, margin: "0 auto" }}>
  {volver && <button type="button" onClick={volver} style={{ ...ghostButtonStyle, color: C.text, padding: "9px 16px" }}>← Volver</button>}
  <div style={{ width: 52, height: 52, background: C.accent, borderRadius: 13, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 20, color: C.bg, margin: "0 auto 12px" }}>MX</div>
  <h1 style={{ fontSize: 23, textAlign: "center", margin: "0 0 18px" }}>{titulo}</h1>{children}</div></main>

const Paso = ({ n, children }) => <div style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 800, fontSize: 17 }}><span style={{ background: C.accent, color: C.bg, borderRadius: "50%", width: 26, height: 26, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0 }}>{n}</span>{children}</div>

function Turno({ codigo, aviso }) {
  const [t, setT] = useState(undefined)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState("")
  const [copiado, setCopiado] = useState(false)
  const archivo = useRef(null)
  const cargar = () => verTurno(codigo).then(({ data }) => setT(data || null))
  useEffect(() => { cargar() }, [])
  async function subir(f) {
    setOcupado(true); setError("")
    try {
      if (f.type === "application/pdf" && f.size > 5e6) throw 0
      const { data, error } = await mandarComprobante(codigo, f.type === "application/pdf" ? f : await achicar(f, 1600))
      if (error || !data) setError("No pudimos recibir el comprobante. Si pasó mucho tiempo, puede que el horario se haya ocupado. Escribinos.")
    } catch { setError("Ese archivo no sirve. Mandá una captura o un PDF de hasta 5 MB.") }
    await cargar(); setOcupado(false)
  }
  if (t === undefined) return <Marco titulo="Tu turno"><p style={{ textAlign: "center" }}>Cargando...</p></Marco>
  if (!t) return <Marco titulo="Tu turno"><p style={{ textAlign: "center" }}>No encontramos este turno.</p></Marco>
  const V = { Reservado: ["⏳", "Falta la seña", `Te guardamos el horario hasta las ${horaDe(t.vence)} h.`], "A confirmar": ["👀", "Estamos revisando tu turno", "Te avisamos por WhatsApp cuando quede confirmado."], Confirmado: ["✅", "¡Turno confirmado!", leerEnvio(t.retiro)?.retiro ? "Pasamos a buscar el equipo. Tenelo cargado, si enciende." : "Te esperamos. Traé el equipo cargado, si enciende."], Rechazado: ["✋", "No pudimos confirmar el turno", t.motivo || "Escribinos y lo resolvemos."], Cancelado: ["🗑️", "Turno cancelado", ""], Vencido: ["⌛", "Se venció la reserva", "No llegó la seña a tiempo. Podés pedir otro turno."], Cumplido: ["🙌", "Ya recibimos tu equipo", ""], "No vino": ["📅", "El turno pasó", "Podés pedir uno nuevo."] }[t.estado]
  return <Marco titulo="Tu turno" volver={() => { window.location.href = "/?turno" }}><div style={{ ...cardStyle, borderColor: t.estado === "Confirmado" ? C.accent : C.border }}>
    <div style={{ fontSize: 21, fontWeight: 800 }}>{V[0]} {V[1]}</div><div style={{ color: suave, margin: "4px 0 14px" }}>{V[2]}</div>
    <div style={{ fontSize: 17, fontWeight: 700, color: C.accent }}>{fmtTurno(t.inicio)}</div>
    <div>{t.servicio} · {t.equipo}</div>{t.precio_inicial > 0 && <div style={{ fontSize: 14 }}>Valor aproximado, todo incluido: <b>{fmtMoney(t.precio_inicial)}</b></div>}<div style={{ color: suave, fontSize: 13 }}>Lleva unos {t.minutos} minutos{t.direccion && ` · ${t.direccion}`}</div>
    {t.retiro && <div style={{ fontSize: 14, marginTop: 8 }}>🛵 {leerEnvio(t.retiro).que}: <b>{leerEnvio(t.retiro).direccion}</b><div style={{ color: suave, fontSize: 13 }}>Sin costo hasta {Number(t.retiro_km)} km. Si es más lejos, te avisamos el costo antes de ir.</div></div>}
    {t.estado === "Reservado" && <div style={{ marginTop: 16, background: C.surface2, borderRadius: 10, padding: 14 }}>
      <div>1. Transferí la seña: <b style={{ fontSize: 20 }}>{fmtMoney(t.sena)}</b></div>
      {t.alias ? <button onClick={() => navigator.clipboard?.writeText(t.alias).then(() => setCopiado(true))} style={{ ...ghostButtonStyle, width: "100%", color: C.text, margin: "8px 0", fontSize: 16 }}>Alias: <b>{t.alias}</b> {copiado ? "✓ copiado" : "📋"}</button> : <p>Pedinos el alias por WhatsApp.</p>}
      {t.titular && <div style={{ color: suave, fontSize: 13 }}>A nombre de {t.titular}</div>}
      <div style={{ margin: "14px 0 8px" }}>2. Adjuntá el comprobante</div>
      <input ref={archivo} type="file" aria-label="Comprobante" accept="image/*,application/pdf" hidden onChange={e => { const f = e.target.files[0]; e.target.value = ""; if (f) subir(f) }} />
      <button style={boton} disabled={ocupado} onClick={() => archivo.current.click()}>{ocupado ? "Enviando..." : "📎 Adjuntar comprobante"}</button>
    </div>}
    {t.condiciones && <details style={{ marginTop: 14, fontSize: 14 }}><summary style={{ cursor: "pointer" }}>Condiciones que aceptaste</summary><div style={{ whiteSpace: "pre-wrap", lineHeight: 1.6, marginTop: 8 }}>{t.condiciones}</div></details>}
    <Error>{error || aviso}</Error>
    <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
      <a href={waLink(t.telefono || WHATSAPP, `Hola! Consulto por mi turno: ${window.location.href}`)} style={{ ...ghostButtonStyle, color: "#25d366", borderColor: "#25d366", textDecoration: "none" }}>📲 Escribinos</a>
      {["Reservado", "A confirmar", "Confirmado"].includes(t.estado) && <button style={ghostButtonStyle} onClick={async () => { if (confirm("¿Cancelar el turno?")) { await cancelarTurno(codigo); cargar() } }}>Cancelar turno</button>}
      {["Vencido", "Cancelado", "Rechazado", "No vino"].includes(t.estado) && <a href="/?turno" style={{ ...primaryButtonStyle, textDecoration: "none" }}>Pedir otro turno</a>}
    </div>
  </div></Marco>
}

const detalleDe = f => [f.detalle.trim(), f.mejor ? "Calidad superior" : "", f.actual ? "Es el teléfono que usa" : "", f.actual && f.contacto.trim() && `Otro contacto: ${f.contacto.trim()}`].filter(Boolean).join(" · ")
const SIN_REGISTRO = /validar tus datos/
// Quien todavía no es cliente se registra acá; el local lo confirma y le guarda el turno
function PedirRegistro({ f, s, monto, telefono }) {
  const [nombre, setNombre] = useState("")
  const [estado, setEstado] = useState({})
  async function registrar() {
    if (nombre.trim().length < 3) return setEstado({ error: "Escribí tu nombre y apellido." })
    setEstado({ ocupado: true })
    const { data, error } = await solicitarRegistro({ nombre, dni: f.dni, telefono: f.telefono, servicio: f.servicio, marca: f.marca, modelo: f.modelo, inicio: f.inicio, retiro: armarEnvio(f.envio, f.direccion), detalle: detalleDe(f) })
    setEstado(error || data?.error ? { error: data?.error || "No pudimos enviarlo. Escribinos por WhatsApp." } : { listo: true })
  }
  const texto = ["Hola! Quiero registrarme para pedir un turno.", `Nombre: ${nombre.trim()}`, `DNI: ${f.dni}`, `Celular: ${f.telefono}`, `Equipo: ${[f.marca, f.modelo].filter(Boolean).join(" ")}`, `Servicio: ${s.nombre}${f.mejor ? " (calidad superior)" : ""}`, ...(monto > 0 ? [`Valor aproximado que vi: ${fmtMoney(monto)}`] : []), `Horario que me sirve: ${fmtTurno(f.inicio)}`, ...(armarEnvio(f.envio, f.direccion) ? [armarEnvio(f.envio, f.direccion)] : []), "", `¿Me pasan los datos para abonar la seña${s.sena > 0 ? ` de ${fmtMoney(s.sena)}` : ""} y que me asignen el turno?`].join("\n")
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
  const [f, setF] = useState({ servicio: "", marca: "", modelo: "", detalle: "", actual: null, contacto: "", envio: "", direccion: "", mejor: false, inicio: "", nombre: "", dni: "", telefono: "", acepta: false })
  const [fotos, setFotos] = useState({})
  const [aviso, setAviso] = useState("")
  const faltaFoto = f.modelo === SIN_MODELO && !fotos.dorso
  const [valor, setValor] = useState(null)
  const [libres, setLibres] = useState(null)
  const [dia, setDia] = useState("")
  const [error, setError] = useState("")
  const [ocupado, setOcupado] = useState(false)
  const poner = c => { setF(x => ({ ...x, ...c })); setError("") }
  useEffect(() => { if (!codigo) opcionesTurno().then(({ data }) => { setOp(data || null); const pedido = new URLSearchParams(window.location.search).get("s"), x = pedido && data?.servicios?.find(y => y.tipo === pedido); if (x) setF(v => ({ ...v, servicio: x.id })) }) }, [])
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
  const monto = (f.mejor && valor?.mejor) || valor?.precio
  const dias = useMemo(() => [...new Set((libres || []).map(l => diaDe(l.inicio)))], [libres])
  async function verHorarios() {
    if (paso === 0) avanzar(1); setLibres(null); setDia(""); poner({ inicio: "" })
    const { data, error } = await turnosLibres(f.servicio, f.marca, f.modelo)
    if (error) setError("No pudimos ver los horarios. Probá de nuevo.")
    setLibres(data || []); if (data?.length) setDia(diaDe(data[0].inicio))
  }
  async function reservar(e) {
    e.preventDefault(); setOcupado(true); setError("")
    const { data, error } = await reservarTurno({ ...f, detalle: detalleDe(f) })
    if (error || data?.error) { setOcupado(false); return setError(data?.error || "No pudimos reservar. Probá de nuevo.") }
    const retiro = armarEnvio(f.envio, f.direccion)
    if (fotos.frente || fotos.dorso || retiro) {
      const r = await completarTurno(data.codigo, fotos, retiro).catch(() => ({ sinRetiro: !!retiro, sinFotos: true }))
      setAviso([r.sinRetiro && "No se registró el envío a domicilio.", r.sinFotos && (fotos.frente || fotos.dorso) && "No llegaron todas las fotos."].filter(Boolean).map(x => `${x} Escribinos por WhatsApp.`).join(" "))
    }
    setOcupado(false)
    window.history.replaceState(null, "", `/?t=${data.codigo}`); setCodigo(data.codigo)
  }
  if (codigo) return <Turno codigo={codigo} aviso={aviso} />
  if (op === undefined) return <Marco titulo="Pedí tu turno"><p style={{ textAlign: "center" }}>Cargando...</p></Marco>
  if (!op?.servicios.length) return <Marco titulo="Pedí tu turno"><p style={{ textAlign: "center" }}>Por ahora no estamos tomando turnos por acá. Escribinos.</p></Marco>
  return <Marco titulo="Pedí tu turno" volver={paso > 0 ? () => window.history.back() : () => { window.location.href = "/?inicio" }}>
    {paso === 0 && <div style={cardStyle}>
      <Paso n={1}>¿Qué le pasa a tu teléfono?</Paso>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, margin: "10px 0 18px" }}>{op.servicios.map(x => <button key={x.id} aria-pressed={f.servicio === x.id} onClick={() => poner({ servicio: x.id })} style={{ ...ghostButtonStyle, textAlign: "left", color: C.text, padding: 13, fontSize: 15, ...(f.servicio === x.id ? { borderColor: C.accent, background: C.surface2 } : {}) }}><div style={{ display: "flex", gap: 12, alignItems: "center" }}><span style={{ fontSize: 24 }}>{ventaDe(x).icono}</span><span><b>{ventaDe(x).problema}</b><span style={{ display: "block", fontSize: 13, color: suave }}>{ventaDe(x).solucion}</span></span></div></button>)}</div>
      <Paso n={2}>¿Qué teléfono es?</Paso><QueTelefono f={f} poner={poner} fotos={fotos} setFotos={setFotos} /><div style={{ height: 12 }} />
      <FieldGroup label="¿Algo más? (opcional)"><input aria-label="Detalle" value={f.detalle} maxLength={300} onChange={e => poner({ detalle: e.target.value })} style={grande} placeholder="Se cayó y no enciende" /></FieldGroup>
      {s && f.modelo && <Solucion s={s} f={f} valor={valor} poner={poner} />}
      <button style={{ ...boton, marginTop: 16, opacity: s && f.modelo && !faltaFoto ? 1 : .5 }} disabled={!s || !f.modelo || faltaFoto} onClick={verHorarios}>Elegir mi horario</button>
    </div>}
    {paso === 1 && <div style={cardStyle}>
      {!libres ? <p>Buscando horarios...</p> : !dias.length ? <p>{error || "No quedan horarios libres por ahora. Escribinos."}</p> : <>
        <p style={{ marginTop: 0 }}>{s.nombre}{f.modelo !== SIN_MODELO && ` para ${f.marca} ${f.modelo}`}: lleva unos <b>{libres[0].minutos} minutos</b>.</p>
        <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 8 }}>{dias.map(d => <button key={d} aria-pressed={d === dia} onClick={() => { setDia(d); poner({ inicio: "" }) }} style={{ ...ghostButtonStyle, flexShrink: 0, color: C.text, ...(d === dia ? { borderColor: C.accent, background: C.surface2 } : {}) }}>{new Date(`${d}T12:00:00`).toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" })}</button>)}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(80px,1fr))", gap: 8, marginTop: 10 }}>{libres.filter(l => diaDe(l.inicio) === dia).map(l => <button key={l.inicio} data-hora aria-pressed={f.inicio === l.inicio} onClick={() => poner({ inicio: l.inicio })} style={{ ...ghostButtonStyle, padding: 12, fontSize: 15, color: C.text, ...(f.inicio === l.inicio ? { background: C.accent, color: C.bg, fontWeight: 800 } : {}) }}>{horaDe(l.inicio)}</button>)}</div>
        <button style={{ ...boton, marginTop: 16, opacity: f.inicio ? 1 : .5 }} disabled={!f.inicio} onClick={() => avanzar(2)}>Seguir</button></>}
      <button style={{ ...ghostButtonStyle, width: "100%", marginTop: 8 }} onClick={() => window.history.back()}>Volver</button>
    </div>}
    {paso === 2 && <form onSubmit={reservar} style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ background: C.surface2, borderRadius: 10, padding: 14 }}><div style={{ fontWeight: 800, fontSize: 17, color: C.accent }}>{fmtTurno(f.inicio)}</div><div style={{ marginTop: 4 }}>{s.nombre}{f.modelo !== SIN_MODELO && ` · ${f.marca} ${f.modelo}`}{f.mejor && " · calidad superior"}</div><div style={{ fontSize: 14, color: suave }}>Repuesto, colocación y garantía incluidos{monto > 0 && <>: <b style={{ color: C.text }}>{fmtMoney(monto)}</b></>}</div>{s.sena > 0 && <div style={{ fontSize: 14, marginTop: 4 }}>Reservás con {fmtMoney(s.sena)}, que se descuentan del total.</div>}</div>
      {op.solo_registrados ? <div style={{ fontSize: 13, color: suave }}>Usá el DNI y el celular con los que ya te atendimos.</div> : <FieldGroup label="Nombre y apellido"><input aria-label="Nombre y apellido" value={f.nombre} onChange={e => poner({ nombre: e.target.value })} style={grande} required /></FieldGroup>}
      <FieldGroup label="DNI"><input aria-label="DNI" inputMode="numeric" value={f.dni} onChange={e => poner({ dni: e.target.value })} style={grande} required /></FieldGroup>
      <FieldGroup label="Celular, con código de área"><input aria-label="Celular" type="tel" value={f.telefono} onChange={e => poner({ telefono: e.target.value })} style={grande} placeholder="11 2345 6789" required /></FieldGroup>
      {op.retiro_km > 0 && <fieldset style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 12, margin: 0 }}><legend style={{ padding: "0 6px", fontWeight: 700 }}>¿Cómo viaja tu teléfono?</legend>
        <label style={{ display: "flex", gap: 10, padding: "6px 0", cursor: "pointer" }}><input type="radio" name="entrega" checked={!f.envio} onChange={() => poner({ envio: "" })} /> Lo llevo y lo retiro en el local</label>
        {Object.entries(ENVIOS).map(([k, [texto]]) => <label key={k} style={{ display: "flex", gap: 10, padding: "6px 0", cursor: "pointer" }}><input type="radio" name="entrega" checked={f.envio === k} onChange={() => poner({ envio: k })} /> {texto}</label>)}
        <div style={{ fontSize: 13, color: suave, marginTop: 4 }}><b style={{ color: C.accent }}>Envío sin costo hasta {Number(op.retiro_km)} km.</b> Más lejos, te confirmamos el costo antes.</div>
        {f.envio && <input aria-label="Dirección" value={f.direccion} maxLength={250} minLength={8} required onChange={e => poner({ direccion: e.target.value })} style={{ ...grande, marginTop: 6 }} placeholder="Calle, número, localidad y timbre" autoComplete="street-address" />}</fieldset>}
      {s.condiciones && <div style={{ background: C.surface2, borderRadius: 10, padding: 14 }}><b>Antes de reservar, tené en cuenta:</b><div style={{ whiteSpace: "pre-wrap", lineHeight: 1.7, marginTop: 6 }}>{s.condiciones}</div></div>}
      <label style={{ display: "flex", gap: 10, alignItems: "flex-start", cursor: "pointer" }}><input type="checkbox" checked={f.acepta} onChange={e => poner({ acepta: e.target.checked })} style={{ marginTop: 4 }} required /> Leí las condiciones y estoy de acuerdo</label>
      {SIN_REGISTRO.test(error) ? <PedirRegistro f={f} s={s} monto={monto} telefono={op.telefono || WHATSAPP} /> : <Error>{error}</Error>}
      <button style={SIN_REGISTRO.test(error) ? { ...ghostButtonStyle, padding: 13 } : boton} disabled={ocupado}>{ocupado ? "Reservando..." : SIN_REGISTRO.test(error) ? "Corregí mis datos: probar de nuevo" : s.sena > 0 ? `Reservar con seña de ${fmtMoney(s.sena)}` : "Pedir turno"}</button>
      <button type="button" style={ghostButtonStyle} onClick={() => { window.history.back(); verHorarios() }}>Cambiar horario</button>
    </form>}
  </Marco>
}
