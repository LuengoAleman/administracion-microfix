import { useEffect, useState } from "react"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { BASE, MODULOS, PREGUNTAS, quedaPendiente, recomendar, VERSIONES } from "../logic/versiones.js"
import { invitar } from "../services/equipoService.js"
import { elegirVersion, listarTalleres } from "../services/versionesService.js"
import { C, cardStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { textoError } from "../utils/errores.js"

const suave = "var(--c-sub,#a3a9bf)"
function Preguntas({ onListo, onCerrar }) {
  const [i, setI] = useState(0), [r, setR] = useState({ extras: [] }), p = PREGUNTAS[i]
  const seguir = n => { setR(n); if (i + 1 < PREGUNTAS.length) setI(i + 1); else onListo(recomendar(n)) }
  return <section style={{ ...cardStyle, borderColor: C.accent, marginBottom: 18 }}><div style={{ fontSize: 13, color: suave }}>Pregunta {i + 1} de {PREGUNTAS.length}</div><div style={{ fontSize: 18, fontWeight: 800, margin: "6px 0 12px" }}>{p.texto}</div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 8 }}>{p.opciones.map(([v, t]) => { const si = p.varias && r.extras.includes(v); return <button key={v} aria-pressed={p.varias ? si : undefined} onClick={() => p.varias ? setR({ ...r, extras: si ? r.extras.filter(x => x !== v) : [...r.extras, v] }) : seguir({ ...r, [p.id]: v })} style={{ ...ghostButtonStyle, color: C.text, padding: 14, ...(si ? { borderColor: C.accent, background: C.surface2 } : {}) }}>{si && "✓ "}{t}</button> })}</div>
    <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14 }}><button style={ghostButtonStyle} onClick={() => i ? setI(i - 1) : onCerrar()}>{i ? "← Anterior" : "Cerrar"}</button>{p.varias && <button style={primaryButtonStyle} onClick={() => seguir(r)}>Ver mi versión</button>}</div></section>
}
const NUEVO = { nombre: "", email: "", taller: "", slug: "", version: 1 }
function Talleres({ toast }) {
  const [lista, setLista] = useState([]), [f, setF] = useState(null), [ocupado, setOcupado] = useState(false)
  const cargar = () => listarTalleres().then(({ data }) => setLista(data || []))
  useEffect(() => { cargar() }, [])
  const c = k => ({ value: f[k], onChange: e => setF({ ...f, [k]: e.target.value }), style: inputStyle, required: true })
  async function crear(e) {
    e.preventDefault(); setOcupado(true)
    const { data, error } = await invitar({ ...f, rol: "gerente", version: Number(f.version), modulos: VERSIONES[f.version].modulos })
    setOcupado(false); if (error) return toast(error.message, "err")
    toast(data.mensaje); setF(null); cargar()
  }
  return <section style={{ ...cardStyle, marginTop: 24 }}><div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}><div style={{ flex: 1 }}><b style={{ fontSize: 16 }}>🏪 Talleres que usan la herramienta</b><div style={{ fontSize: 13, color: suave }}>Solo ves cuánto la usan. Sus clientes y órdenes son privados.</div></div><button style={primaryButtonStyle} onClick={() => setF(f ? null : NUEVO)}>{f ? "Cerrar" : "+ Sumar taller"}</button></div>
    {f && <form onSubmit={crear} style={{ marginTop: 14 }}><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12 }}>
      <FieldGroup label="Nombre del taller"><input aria-label="Nombre del taller" {...c("taller")} onChange={e => setF({ ...f, taller: e.target.value, slug: e.target.value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) })} /></FieldGroup>
      <FieldGroup label="Nombre en el enlace"><input aria-label="Nombre en el enlace" {...c("slug")} pattern="[a-z0-9][a-z0-9\-]{2,39}" title="Minúsculas, números y guiones" /></FieldGroup>
      <FieldGroup label="Dueño"><input aria-label="Dueño" {...c("nombre")} /></FieldGroup><FieldGroup label="Correo del dueño"><input aria-label="Correo del dueño" type="email" {...c("email")} /></FieldGroup>
      <FieldGroup label="Versión inicial"><select aria-label="Versión inicial" {...c("version")}>{Object.entries(VERSIONES).map(([k, v]) => <option key={k} value={k}>{v.nombre}</option>)}</select></FieldGroup></div>
      <button style={{ ...primaryButtonStyle, marginTop: 12 }} disabled={ocupado}>{ocupado ? "Creando..." : "Crear taller y enviar invitación"}</button></form>}
    {lista.map((t, i) => <div key={i} style={{ borderTop: `1px solid ${C.border}`, padding: "10px 0", marginTop: 10, display: "flex", gap: 14, flexWrap: "wrap" }}><b style={{ flex: 1, minWidth: 160 }}>{t.nombre || "Microfix"}</b><span>{VERSIONES[t.version]?.nombre}</span><span style={{ color: suave }}>{t.personas} personas · {t.ordenes} órdenes en 30 días</span></div>)}</section>
}
export function Versiones({ guia, recargarGuia, toast, compras, turnos, entregas }) {
  const actuales = guia?.modulos || Object.keys(MODULOS)
  const [preguntas, setPreguntas] = useState(false), [sugerida, setSugerida] = useState(null), [ocupado, setOcupado] = useState(false)
  async function usar(version, modulos) {
    const queda = quedaPendiente(modulos, { compras, turnos, entregas })
    if (queda.length && !confirm(`Vas a dejar de ver: ${queda.join(", ")}. No se borra nada y vuelve si activás esa función. ¿Seguimos?`)) return
    setOcupado(true); const { error } = await elegirVersion(version, modulos); setOcupado(false)
    if (error) return toast(textoError(error), "err")
    setSugerida(null); await recargarGuia(); toast(`Versión: ${VERSIONES[version].nombre}`)
  }
  const disponibles = Object.keys(MODULOS).filter(m => m !== "guardia" || guia?.principal)
  const limpio = l => l.filter(m => disponibles.includes(m))
  return <div>
    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 16 }}><div style={{ flex: 1, minWidth: 240 }}><div style={{ fontSize: 20, fontWeight: 800 }}>🧩 Versión de la herramienta</div><div style={{ fontSize: 13, color: suave }}>Elegí la que va con tu taller hoy. Podés subir o bajar cuando quieras: los datos no se pierden.</div></div><button style={primaryButtonStyle} onClick={() => setPreguntas(true)}>Ayudame a elegir</button></div>
    {preguntas && <Preguntas onCerrar={() => setPreguntas(false)} onListo={s => { setSugerida({ ...s, modulos: limpio(s.modulos) }); setPreguntas(false) }} />}
    {sugerida && <section role="status" style={{ ...cardStyle, borderColor: C.accent, marginBottom: 18 }}><div style={{ fontSize: 13, color: suave }}>Para tu taller te conviene</div><div style={{ fontSize: 21, fontWeight: 800 }}>{VERSIONES[sugerida.version].nombre}</div>
      {sugerida.modulos.some(m => !VERSIONES[sugerida.version].modulos.includes(m)) && <p style={{ margin: "6px 0" }}>Más lo que ya usan: {sugerida.modulos.filter(m => !VERSIONES[sugerida.version].modulos.includes(m)).map(m => MODULOS[m][0].toLowerCase()).join(", ")}.</p>}
      <button style={{ ...primaryButtonStyle, marginTop: 8 }} disabled={ocupado} onClick={() => usar(sugerida.version, sugerida.modulos)}>Usar esta versión</button></section>}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 14, marginBottom: 24 }}>{Object.entries(VERSIONES).map(([k, v]) => { const es = guia?.version === Number(k), previa = VERSIONES[k - 1]; return <section key={k} style={{ ...cardStyle, display: "flex", flexDirection: "column", borderColor: es ? C.accent : C.border }}>
      <b style={{ fontSize: 17 }}>{v.nombre}</b><div style={{ color: suave, fontSize: 13, marginBottom: 10 }}>{v.para}</div>
      {previa && <div style={{ fontSize: 13, marginBottom: 6 }}>Todo lo de {previa.nombre}, más:</div>}
      <ul style={{ margin: "0 0 14px", paddingLeft: 18, lineHeight: 1.7, flex: 1 }}>{(previa ? limpio(v.modulos).filter(m => !previa.modulos.includes(m)).map(m => MODULOS[m][0]) : BASE).map(t => <li key={t}>{t}</li>)}</ul>
      {es ? <div style={{ color: C.accent, fontWeight: 800 }}>✓ La que usás ahora</div> : <button style={{ ...ghostButtonStyle, color: C.text }} disabled={ocupado} onClick={() => usar(Number(k), limpio(v.modulos))}>Usar esta versión</button>}</section> })}</div>
    <section style={cardStyle}><b style={{ fontSize: 16 }}>Ajustar función por función</b><div style={{ fontSize: 13, color: suave, marginBottom: 10 }}>Para sumar o sacar algo sin cambiar de versión.</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 10 }}>{disponibles.map(m => { const si = actuales.includes(m); return <label key={m} style={{ display: "flex", gap: 10, border: `1px solid ${si ? C.accent : C.border}`, borderRadius: 10, padding: 12, cursor: "pointer" }}><input type="checkbox" checked={si} disabled={ocupado} onChange={() => usar(guia?.version || 4, limpio(si ? actuales.filter(x => x !== m) : [...actuales, m]))} /><span><b>{MODULOS[m][0]}</b><span style={{ display: "block", fontSize: 13, color: suave }}>{MODULOS[m][1]}</span></span></label> })}</div></section>
    {guia?.plataforma && <Talleres toast={toast} />}
  </div>
}
