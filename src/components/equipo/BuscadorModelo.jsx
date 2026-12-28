import { useEffect, useMemo, useRef, useState } from "react"
import { aplanar, buscarModelos, semejantes } from "../../logic/modelos.js"
import { conMouse } from "../../logic/teclado.js"
import { C, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { useCatalogos } from "../common/Catalogos.jsx"
import { FieldGroup } from "../common/FieldGroup.jsx"

let guardada
export const cargarModelos = () => guardada ||= fetch("/modelos.json").then(r => { if (!r.ok) throw 0; return r.json() }).then(aplanar).catch(() => { guardada = null; return [] })
// "tcl 40 se" → marca TCL, modelo 40 SE. Si la primera palabra no es una marca, la marca queda para completar
export function separarMarca(texto, marcas, actual = "") {
  const t = texto.trim().replace(/\s+/g, " "), m = marcas.find(x => t.toLowerCase().startsWith(x.toLowerCase() + " "))
  return m ? { marca: m, modelo: t.slice(m.length + 1) } : { marca: actual, modelo: t }
}

function ModeloNuevo({ inicial, marcas, onListo, onCancelar }) {
  const { agregarModelo } = useCatalogos()
  const [f, setF] = useState(inicial)
  const [sumar, setSumar] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const listo = f.marca.trim().length > 1 && f.modelo.trim()
  async function usar() {
    if (!listo || ocupado) return
    const marca = marcas.find(x => x.toLowerCase() === f.marca.trim().toLowerCase()) || f.marca.trim(), m = { marca, modelo: f.modelo.trim() }
    if (sumar) { setOcupado(true); const ok = await agregarModelo(m); setOcupado(false); if (!ok) return }
    onListo(m)
  }
  return <div data-campos role="group" aria-label="Modelo nuevo" style={{ border: `1px solid ${C.accent}`, borderRadius: 10, padding: 14, marginTop: 8 }}>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
      <FieldGroup label="Marca"><input aria-label="Marca del modelo nuevo" list="marcas-conocidas" autoFocus={!f.marca} maxLength={40} value={f.marca} onChange={e => setF({ ...f, marca: e.target.value })} style={inputStyle} /><datalist id="marcas-conocidas">{marcas.map(m => <option key={m} value={m} />)}</datalist></FieldGroup>
      <FieldGroup label="Modelo"><input aria-label="Nombre del modelo nuevo" autoFocus={!!f.marca} maxLength={80} value={f.modelo} onChange={e => setF({ ...f, modelo: e.target.value })} style={inputStyle} /></FieldGroup></div>
    <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "12px 0", cursor: "pointer" }}><input type="checkbox" checked={sumar} onChange={e => setSumar(e.target.checked)} /> Agregarlo a la lista de modelos, para la próxima vez</label>
    <div style={{ display: "flex", gap: 8 }}><button type="button" data-principal="avanza" disabled={!listo || ocupado} onClick={usar} style={{ ...primaryButtonStyle, opacity: listo && !ocupado ? 1 : .5 }}>{sumar ? "Agregar y usar" : "Usar este"}</button><button type="button" onClick={onCancelar} style={ghostButtonStyle}>Cancelar</button></div>
  </div>
}

export function BuscadorModelo({ marca, modelo, onElegir, ...resto }) {
  const { modelos, agregarModelo } = useCatalogos()
  const [general, setLista] = useState([])
  const [texto, setTexto] = useState("")
  const [activo, setActivo] = useState(0)
  const [nuevo, setNuevo] = useState(null)
  const buscador = useRef(null)
  useEffect(() => { cargarModelos().then(setLista) }, [])
  const lista = useMemo(() => {
    const propios = aplanar(modelos.reduce((a, m) => ({ ...a, [m.marca]: [...(a[m.marca] || []), [m.modelo, ""]] }), {}))
    const ya = new Set(general.map(m => `${m.marca}|${m.modelo}`.toLowerCase()))
    return [...propios.filter(m => !ya.has(`${m.marca}|${m.modelo}`.toLowerCase())), ...general]
  }, [general, modelos])
  const marcas = useMemo(() => [...new Set(lista.map(m => m.marca))].sort((a, b) => a.localeCompare(b)), [lista])
  const res = useMemo(() => buscarModelos(lista, texto), [lista, texto])
  const parecidos = useMemo(() => semejantes(lista, marca, modelo), [lista, marca, modelo])
  const elegir = m => { onElegir(m); setTexto(""); setActivo(0); setNuevo(null) }
  // Quien atiende lo agrega a la lista; en la página pública solo se usa lo escrito
  const libre = () => { if (agregarModelo) return setNuevo(separarMarca(texto, marcas, marca)); const [a, ...b] = texto.trim().split(/\s+/); elegir(b.length ? { marca: a, modelo: b.join(" ") } : { marca: marca || "", modelo: a }) }
  const tecla = e => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActivo(a => Math.min(a + 1, res.length)) }
    if (e.key === "ArrowUp") { e.preventDefault(); setActivo(a => Math.max(a - 1, 0)) }
    if (e.key === "Escape" && texto) { e.preventDefault(); setTexto("") }
    if (e.key === "Enter" && texto.trim()) { e.preventDefault(); res[activo] ? elegir(res[activo]) : libre() }
  }
  return <div>
    {modelo && <div style={{ marginBottom: 8, padding: "10px 14px", border: `1px solid ${C.accent}`, borderRadius: 8, fontWeight: 800, fontSize: 16 }}>📱 {marca} {modelo}</div>}
    {parecidos.length > 0 && !texto && <div style={{ marginBottom: 10 }}><div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)", marginBottom: 6 }}>¿Seguro que es ese? Estos se parecen:</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{parecidos.map(m => <button key={m.modelo} type="button" onClick={() => elegir(m)} style={{ ...ghostButtonStyle, padding: "7px 11px", color: C.text }}>{m.modelo}</button>)}</div></div>}
    <input ref={buscador} {...resto} aria-label="Buscar modelo" value={texto} onChange={e => { setTexto(e.target.value); setActivo(0); setNuevo(null) }} onKeyDown={tecla} placeholder={modelo ? "Cambiar modelo..." : "Escribí el modelo o el código: a54, moto g32, SM-A546E"} style={{ ...inputStyle, fontSize: 16, padding: 12 }} autoComplete="off" />
    {general.length > 0 && !texto && !modelo && <div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)", marginTop: 5 }}>Buscá entre {lista.length.toLocaleString("es-AR")} modelos de {marcas.length} marcas. Con ↑ ↓ elegís y con Enter aceptás.</div>}
    {nuevo ? <ModeloNuevo key={nuevo.marca + nuevo.modelo} inicial={nuevo} marcas={marcas} onListo={m => { elegir(m); if (conMouse()) buscador.current?.focus() }} onCancelar={() => { setNuevo(null); if (conMouse()) buscador.current?.focus() }} />
      : texto.trim() && <div role="listbox" style={{ border: `1px solid ${C.border}`, borderRadius: 8, marginTop: 6, overflow: "hidden" }}>
      {res.map((m, i) => <div key={m.marca + m.modelo} role="option" aria-selected={i === activo} onClick={() => elegir(m)} onMouseMove={e => { if (e.movementX || e.movementY) setActivo(i) }} style={{ padding: "9px 12px", cursor: "pointer", background: i === activo ? C.surface2 : C.bg, boxShadow: i === activo ? `inset 3px 0 ${C.accent}` : "none", display: "flex", gap: 10, alignItems: "baseline" }}>
        <span style={{ fontWeight: 700 }}>{m.marca} {m.modelo}</span><span style={{ fontSize: 11, color: C.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.codigos}</span>
      </div>)}
      <div role="option" aria-selected={activo === res.length} onClick={libre} onMouseMove={e => { if (e.movementX || e.movementY) setActivo(res.length) }} style={{ padding: "9px 12px", cursor: "pointer", fontSize: 13, color: C.accent, background: activo === res.length ? C.surface2 : C.bg, boxShadow: activo === res.length ? `inset 3px 0 ${C.accent}` : "none" }}>{agregarModelo ? `➕ No está: agregar «${texto.trim()}»` : `${res.length ? "No está en la lista:" : "No lo encontré."} usar «${texto.trim()}»`}</div>
    </div>}
  </div>
}
