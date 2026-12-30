import { useState } from "react"
import { colorDano } from "../../logic/marcas.js"
import { detallesDe, reparacionesDe } from "../../logic/recepcion.js"
import { flechasEntreBotones } from "../../logic/teclado.js"
import { C, ghostButtonStyle } from "../../styles/theme.js"
import { EstadoEquipo } from "./EstadoEquipo.jsx"
import { OtroTipo } from "./OtroTipo.jsx"
// A la izquierda lo que tiene, a la derecha lo que se le puede hacer. Marcar un detalle no obliga a repararlo
export function DetalleYReparacion({ estado, tipo, repTypes, onEstado, onAlternar }) {
  const [otra, setOtra] = useState(false)
  const [sumar, setSumar] = useState(false)
  const [libre, setLibre] = useState(false)
  const detalles = detallesDe(estado).filter(d => d.nombre !== "Sin daños a la vista"), elegidas = reparacionesDe(tipo), propuestas = new Set(detalles.flatMap(d => d.propone))
  const sueltas = elegidas.filter(t => !propuestas.has(t))
  const rep = (t, color) => { const si = elegidas.includes(t); return <button key={t} type="button" data-reparacion={t} aria-pressed={si} onClick={() => onAlternar(t)} style={{ ...ghostButtonStyle, padding: "10px 13px", color: C.text, border: `1px ${si ? "solid" : "dashed"} ${si ? color : C.border}`, ...(si ? { background: C.surface2, fontWeight: 800, boxShadow: `inset 3px 0 ${color}` } : {}) }}>{si ? "✓" : "+"} {t}</button> }
  const abrir = { ...ghostButtonStyle, padding: "9px 13px" }
  return <section aria-label="Detalles y reparación" style={{ marginBottom: 14 }}>
    <div style={{ fontWeight: 800 }}>¿Qué quiere reparar?</div>
    <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", margin: "2px 0 8px" }}>{detalles.length ? "Al lado de cada detalle tocá la reparación que acepta. Lo que no toques queda solo anotado." : "No hay detalles marcados. Podés sumar uno o elegir la reparación."}</div>
    {detalles.map(d => { const color = colorDano(d.nombre); return <div key={d.nombre} data-detalle={d.nombre} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, padding: "9px 0", borderBottom: `1px solid ${C.border}` }}>
      <span style={{ flex: "1 1 150px", fontWeight: 700, display: "flex", gap: 8, alignItems: "center", minWidth: 0 }}><span aria-hidden="true" style={{ width: 11, height: 11, borderRadius: 11, background: color, flex: "none" }} /><span style={{ overflowWrap: "anywhere" }}>{d.nombre}</span></span>
      <span style={{ flex: "2 1 200px", display: "flex", gap: 6, flexWrap: "wrap" }}>{d.propone.length ? d.propone.map(t => rep(t, color)) : <span style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>Queda anotado</span>}</span></div> })}
    {sueltas.length > 0 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>{sueltas.map(t => rep(t, C.accent))}</div>}
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}><button type="button" aria-expanded={sumar} onClick={() => setSumar(!sumar)} style={abrir}>{sumar ? "Cerrar detalles" : "Sumar un detalle"}</button><button type="button" aria-expanded={otra} onClick={() => setOtra(!otra)} style={abrir}>{otra ? "Cerrar lista" : "Otra reparación"}</button></div>
    {sumar && <div style={{ marginTop: 12 }}><EstadoEquipo titulo="Detalles del equipo" valor={estado} onCambio={onEstado} /></div>}
    {otra && <div onKeyDown={flechasEntreBotones} role="group" aria-label="Todas las reparaciones" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))", gap: 8, marginTop: 12 }}>
      {repTypes.filter(t => t !== "Otro").map(t => { const si = elegidas.includes(t); return <button key={t} type="button" aria-pressed={si} onClick={() => onAlternar(t)} style={{ ...ghostButtonStyle, padding: 12, color: C.text, ...(si ? { border: `1px solid ${C.accent}`, background: C.surface2, fontWeight: 800 } : {}) }}>{t}</button> })}
      <button type="button" aria-pressed={libre} onClick={() => setLibre(!libre)} style={{ ...ghostButtonStyle, padding: 12, color: C.text }}>Otro</button></div>}
    {otra && libre && <OtroTipo onListo={(t, a) => { onAlternar(t, a); setLibre(false) }} onCancelar={() => setLibre(false)} />}
  </section>
}
