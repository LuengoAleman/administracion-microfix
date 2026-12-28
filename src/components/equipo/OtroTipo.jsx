import { useState } from "react"
import { AREAS } from "../../config/areas.js"
import { areaPorTipo, reglaTipo } from "../../logic/areas.js"
import { C, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { useCatalogos } from "../common/Catalogos.jsx"
import { FieldGroup } from "../common/FieldGroup.jsx"

const REPUESTOS = ["Pantallas", "Vidrios", "Baterías", "Conectores", "Cámaras", "Otros"]
// Se abre al elegir "Otro": se escribe la reparación y, si se quiere, queda como un tipo más
export function OtroTipo({ inicial = "", onListo, onCancelar }) {
  const { repTypes, agregarTipo } = useCatalogos()
  const [nombre, setNombre] = useState(inicial)
  const [areaElegida, setArea] = useState("")
  const [catElegida, setCat] = useState(null)
  const [sumar, setSumar] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const limpio = nombre.trim().replace(/\s+/g, " ")
  const igual = repTypes?.find(t => t !== "Otro" && t.toLowerCase() === limpio.toLowerCase())
  const area = areaElegida || areaPorTipo(limpio), categoria = catElegida ?? (reglaTipo(limpio)?.categoria || "")
  const listo = limpio.length >= 3 && limpio.toLowerCase() !== "otro"
  async function usar() {
    if (!listo || ocupado) return
    if (igual) return onListo(igual)
    if (!sumar || !agregarTipo) return onListo(limpio, area)
    setOcupado(true)
    const ok = await agregarTipo({ nombre: limpio, area, categoria })
    setOcupado(false)
    if (ok) onListo(limpio, area)
  }
  return <div data-campos role="group" aria-label="Otra reparación" style={{ border: `1px solid ${C.accent}`, borderRadius: 10, padding: 14, margin: "8px 0 14px" }}>
    <FieldGroup label="¿Qué reparación es?"><input aria-label="Escribir la reparación" autoFocus value={nombre} maxLength={60} onChange={e => setNombre(e.target.value)} placeholder="Ej: cambio de tapa trasera" style={{ ...inputStyle, fontSize: 16, padding: 12 }} /></FieldGroup>
    {igual ? <p style={{ color: C.accent, margin: "8px 0" }}>Ya está en la lista: {igual}</p> : <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10, margin: "10px 0" }}>
        <FieldGroup label="¿Quién la hace?"><select aria-label="Área de la reparación" value={area} onChange={e => setArea(e.target.value)} style={inputStyle}>{AREAS.filter(a => !["envio", "retiro"].includes(a.id)).map(a => <option key={a.id} value={a.id}>{a.label}</option>)}</select></FieldGroup>
        {sumar && <FieldGroup label="¿Lleva repuesto?"><select aria-label="Repuesto de la reparación" value={categoria} onChange={e => setCat(e.target.value)} style={inputStyle}><option value="">No lleva</option>{REPUESTOS.map(x => <option key={x}>{x}</option>)}</select></FieldGroup>}
      </div>
      {agregarTipo && <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer", marginBottom: 12 }}><input type="checkbox" checked={sumar} onChange={e => setSumar(e.target.checked)} /> Agregar a los tipos de reparación, para la próxima vez</label>}</>}
    <div style={{ display: "flex", gap: 8 }}><button type="button" data-principal="avanza" disabled={!listo || ocupado} onClick={usar} style={{ ...primaryButtonStyle, opacity: listo && !ocupado ? 1 : .5 }}>{igual || !sumar ? "Usar esta" : "Agregar y usar"}</button><button type="button" onClick={onCancelar} style={ghostButtonStyle}>Cancelar</button></div>
  </div>
}
// Lista desplegable con los tipos del taller. "Otro" abre el cuadro para escribirla
export function SelectorTipo({ value, onChange, vacio, style, ...resto }) {
  const { repTypes } = useCatalogos()
  const [otro, setOtro] = useState(false)
  const lista = [...new Set([value, ...repTypes].filter(t => t && t !== "Otro"))]
  return <><select {...resto} value={otro ? "Otro" : value || ""} onChange={e => { if (e.target.value === "Otro") return setOtro(true); setOtro(false); onChange(e.target.value) }} style={{ ...inputStyle, ...style }}>{vacio && !value && <option value="">{vacio}</option>}{lista.map(t => <option key={t}>{t}</option>)}<option value="Otro">Otro: escribirla…</option></select>
    {otro && <OtroTipo onListo={(t, a) => { setOtro(false); onChange(t, a) }} onCancelar={() => setOtro(false)} />}</>
}
