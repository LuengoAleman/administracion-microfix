import { useEffect, useMemo, useRef, useState } from "react"
import { BuscadorModelo } from "../components/equipo/BuscadorModelo.jsx"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { cancelarTurno, mandarComprobante, opcionesTurno, reservarTurno, turnosLibres, verTurno } from "../services/turnosService.js"
import { C, cardStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { diaDe, fmtMoney, fmtTurno, horaDe, waLink } from "../utils/formatters.js"
import { achicar } from "../utils/imagen.js"
import "../styles/global.css"

const grande = { ...inputStyle, fontSize: 16, padding: 13 }
const boton = { ...primaryButtonStyle, width: "100%", padding: 15, fontSize: 16 }
const suave = "#a3a9bf"
const Error = ({ children }) => children ? <p role="alert" style={{ color: "#ff8fa3", textAlign: "center" }}>{children}</p> : null
const Marco = ({ titulo, children }) => <main style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "system-ui,'Segoe UI',sans-serif", padding: "28px 18px" }}><div style={{ maxWidth: 480, margin: "0 auto" }}>
  <div style={{ width: 52, height: 52, background: C.accent, borderRadius: 13, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 20, color: C.bg, margin: "0 auto 12px" }}>MX</div>
  <h1 style={{ fontSize: 23, textAlign: "center", margin: "0 0 18px" }}>{titulo}</h1>{children}</div></main>

function Turno({ codigo }) {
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
  const V = { Reservado: ["⏳", "Falta la seña", `Te guardamos el horario hasta las ${horaDe(t.vence)} h.`], "A confirmar": ["👀", "Estamos revisando tu turno", "Te avisamos por WhatsApp cuando quede confirmado."], Confirmado: ["✅", "¡Turno confirmado!", "Te esperamos. Traé el equipo cargado, si enciende."], Rechazado: ["✋", "No pudimos confirmar el turno", t.motivo || "Escribinos y lo resolvemos."], Cancelado: ["🗑️", "Turno cancelado", ""], Vencido: ["⌛", "Se venció la reserva", "No llegó la seña a tiempo. Podés pedir otro turno."], Cumplido: ["🙌", "Ya recibimos tu equipo", ""], "No vino": ["📅", "El turno pasó", "Podés pedir uno nuevo."] }[t.estado]
  return <Marco titulo="Tu turno"><div style={{ ...cardStyle, borderColor: t.estado === "Confirmado" ? C.accent : C.border }}>
    <div style={{ fontSize: 21, fontWeight: 800 }}>{V[0]} {V[1]}</div><div style={{ color: suave, margin: "4px 0 14px" }}>{V[2]}</div>
    <div style={{ fontSize: 17, fontWeight: 700, color: C.accent }}>{fmtTurno(t.inicio)}</div>
    <div>{t.servicio} · {t.equipo}</div><div style={{ color: suave, fontSize: 13 }}>Lleva unos {t.minutos} minutos{t.direccion && ` · ${t.direccion}`}</div>
    {t.estado === "Reservado" && <div style={{ marginTop: 16, background: C.surface2, borderRadius: 10, padding: 14 }}>
      <div>1. Transferí la seña: <b style={{ fontSize: 20 }}>{fmtMoney(t.sena)}</b></div>
      {t.alias ? <button onClick={() => navigator.clipboard?.writeText(t.alias).then(() => setCopiado(true))} style={{ ...ghostButtonStyle, width: "100%", color: C.text, margin: "8px 0", fontSize: 16 }}>Alias: <b>{t.alias}</b> {copiado ? "✓ copiado" : "📋"}</button> : <p>Pedinos el alias por WhatsApp.</p>}
      {t.titular && <div style={{ color: suave, fontSize: 13 }}>A nombre de {t.titular}</div>}
      <div style={{ margin: "14px 0 8px" }}>2. Adjuntá el comprobante</div>
      <input ref={archivo} type="file" aria-label="Comprobante" accept="image/*,application/pdf" hidden onChange={e => { const f = e.target.files[0]; e.target.value = ""; if (f) subir(f) }} />
      <button style={boton} disabled={ocupado} onClick={() => archivo.current.click()}>{ocupado ? "Enviando..." : "📎 Adjuntar comprobante"}</button>
    </div>}
    {t.condiciones && <details style={{ marginTop: 14, fontSize: 14 }}><summary style={{ cursor: "pointer" }}>Condiciones que aceptaste</summary><div style={{ whiteSpace: "pre-wrap", lineHeight: 1.6, marginTop: 8 }}>{t.condiciones}</div></details>}
    <Error>{error}</Error>
    <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
      {t.telefono && <a href={waLink(t.telefono, `Hola! Consulto por mi turno: ${window.location.href}`)} style={{ ...ghostButtonStyle, color: "#25d366", borderColor: "#25d366", textDecoration: "none" }}>📲 Escribinos</a>}
      {["Reservado", "A confirmar", "Confirmado"].includes(t.estado) && <button style={ghostButtonStyle} onClick={async () => { if (confirm("¿Cancelar el turno?")) { await cancelarTurno(codigo); cargar() } }}>Cancelar turno</button>}
      {["Vencido", "Cancelado", "Rechazado", "No vino"].includes(t.estado) && <a href="/?turno" style={{ ...primaryButtonStyle, textDecoration: "none" }}>Pedir otro turno</a>}
    </div>
  </div></Marco>
}

// Página pública de turnos, sin usuario ni contraseña
export function PedirTurno({ codigo: inicial }) {
  const [codigo, setCodigo] = useState(inicial)
  const [op, setOp] = useState(undefined)
  const [paso, setPaso] = useState(0)
  const [f, setF] = useState({ servicio: "", marca: "", modelo: "", detalle: "", inicio: "", nombre: "", dni: "", telefono: "", acepta: false })
  const [libres, setLibres] = useState(null)
  const [dia, setDia] = useState("")
  const [error, setError] = useState("")
  const [ocupado, setOcupado] = useState(false)
  const poner = c => { setF(x => ({ ...x, ...c })); setError("") }
  useEffect(() => { if (!codigo) opcionesTurno().then(({ data }) => setOp(data || null)) }, [])
  const s = op?.servicios?.find(x => x.id === f.servicio)
  const dias = useMemo(() => [...new Set((libres || []).map(l => diaDe(l.inicio)))], [libres])
  async function verHorarios() {
    setPaso(1); setLibres(null); setDia(""); poner({ inicio: "" })
    const { data, error } = await turnosLibres(f.servicio, f.marca, f.modelo)
    if (error) setError("No pudimos ver los horarios. Probá de nuevo.")
    setLibres(data || []); if (data?.length) setDia(diaDe(data[0].inicio))
  }
  async function reservar(e) {
    e.preventDefault(); setOcupado(true); setError("")
    const { data, error } = await reservarTurno(f)
    setOcupado(false)
    if (error || data?.error) return setError(data?.error || "No pudimos reservar. Probá de nuevo.")
    window.history.replaceState(null, "", `/?t=${data.codigo}`); setCodigo(data.codigo)
  }
  if (codigo) return <Turno codigo={codigo} />
  if (op === undefined) return <Marco titulo="Pedí tu turno"><p style={{ textAlign: "center" }}>Cargando...</p></Marco>
  if (!op?.servicios.length) return <Marco titulo="Pedí tu turno"><p style={{ textAlign: "center" }}>Por ahora no estamos tomando turnos por acá. Escribinos.</p></Marco>
  return <Marco titulo="Pedí tu turno">
    {paso === 0 && <div style={cardStyle}>
      <b>¿Qué necesitás?</b>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, margin: "10px 0 18px" }}>{op.servicios.map(x => <button key={x.id} aria-pressed={f.servicio === x.id} onClick={() => poner({ servicio: x.id })} style={{ ...ghostButtonStyle, textAlign: "left", color: C.text, padding: 13, fontSize: 15, ...(f.servicio === x.id ? { borderColor: C.accent, background: C.surface2 } : {}) }}><b>{x.nombre}</b>{(x.precio_inicial > 0 || x.sena > 0) && <div style={{ fontSize: 13, color: suave }}>{[x.precio_inicial > 0 && `Valor inicial ${fmtMoney(x.precio_inicial)}`, x.sena > 0 && `Seña ${fmtMoney(x.sena)}`].filter(Boolean).join(" · ")}</div>}</button>)}</div>
      <b>¿Qué equipo tenés?</b><div style={{ margin: "10px 0" }}><BuscadorModelo marca={f.marca} modelo={f.modelo} onElegir={m => poner({ marca: m.marca, modelo: m.modelo })} /></div>
      <FieldGroup label="¿Algo más? (opcional)"><input aria-label="Detalle" value={f.detalle} maxLength={300} onChange={e => poner({ detalle: e.target.value })} style={grande} placeholder="Se cayó y no enciende" /></FieldGroup>
      <button style={{ ...boton, marginTop: 16, opacity: s && f.modelo ? 1 : .5 }} disabled={!s || !f.modelo} onClick={verHorarios}>Ver horarios</button>
    </div>}
    {paso === 1 && <div style={cardStyle}>
      {!libres ? <p>Buscando horarios...</p> : !dias.length ? <p>{error || "No quedan horarios libres por ahora. Escribinos."}</p> : <>
        <p style={{ marginTop: 0 }}>{s.nombre} para {f.marca} {f.modelo}: lleva unos <b>{libres[0].minutos} minutos</b>.</p>
        <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 8 }}>{dias.map(d => <button key={d} aria-pressed={d === dia} onClick={() => { setDia(d); poner({ inicio: "" }) }} style={{ ...ghostButtonStyle, flexShrink: 0, color: C.text, ...(d === dia ? { borderColor: C.accent, background: C.surface2 } : {}) }}>{new Date(`${d}T12:00:00`).toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" })}</button>)}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(80px,1fr))", gap: 8, marginTop: 10 }}>{libres.filter(l => diaDe(l.inicio) === dia).map(l => <button key={l.inicio} data-hora aria-pressed={f.inicio === l.inicio} onClick={() => poner({ inicio: l.inicio })} style={{ ...ghostButtonStyle, padding: 12, fontSize: 15, color: C.text, ...(f.inicio === l.inicio ? { background: C.accent, color: C.bg, fontWeight: 800 } : {}) }}>{horaDe(l.inicio)}</button>)}</div>
        <button style={{ ...boton, marginTop: 16, opacity: f.inicio ? 1 : .5 }} disabled={!f.inicio} onClick={() => setPaso(2)}>Seguir</button></>}
      <button style={{ ...ghostButtonStyle, width: "100%", marginTop: 8 }} onClick={() => setPaso(0)}>Volver</button>
    </div>}
    {paso === 2 && <form onSubmit={reservar} style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ fontWeight: 700, color: C.accent }}>{fmtTurno(f.inicio)}</div>
      {op.solo_registrados ? <div style={{ fontSize: 13, color: suave }}>Usá el DNI y el celular con los que ya te atendimos.</div> : <FieldGroup label="Nombre y apellido"><input aria-label="Nombre y apellido" value={f.nombre} onChange={e => poner({ nombre: e.target.value })} style={grande} required /></FieldGroup>}
      <FieldGroup label="DNI"><input aria-label="DNI" inputMode="numeric" value={f.dni} onChange={e => poner({ dni: e.target.value })} style={grande} required /></FieldGroup>
      <FieldGroup label="Celular, con código de área"><input aria-label="Celular" type="tel" value={f.telefono} onChange={e => poner({ telefono: e.target.value })} style={grande} placeholder="11 2345 6789" required /></FieldGroup>
      {s.condiciones && <div style={{ background: C.surface2, borderRadius: 10, padding: 14 }}><b>Antes de reservar, tené en cuenta:</b><div style={{ whiteSpace: "pre-wrap", lineHeight: 1.7, marginTop: 6 }}>{s.condiciones}</div></div>}
      <label style={{ display: "flex", gap: 10, alignItems: "flex-start", cursor: "pointer" }}><input type="checkbox" checked={f.acepta} onChange={e => poner({ acepta: e.target.checked })} style={{ marginTop: 4 }} required /> Leí las condiciones y estoy de acuerdo</label>
      <Error>{error}</Error>
      <button style={boton} disabled={ocupado}>{ocupado ? "Reservando..." : s.sena > 0 ? `Reservar con seña de ${fmtMoney(s.sena)}` : "Pedir turno"}</button>
      <button type="button" style={ghostButtonStyle} onClick={verHorarios}>Cambiar horario</button>
    </form>}
  </Marco>
}
