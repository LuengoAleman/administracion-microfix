import { useState } from "react"
import { C, ghostButtonStyle, inputStyle } from "../../styles/theme.js"
import { FieldGroup } from "../common/FieldGroup.jsx"
import { guardarImpresoras, HOJAS, leerImpresoras, PLANCHAS, ROLLOS, TIPOS, TIPOS_ETIQUETA } from "../../utils/impresoras.js"

const grilla = { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 12 }
const Sel = ({ nombre, valor, opciones, onChange }) => <FieldGroup label={nombre}><select aria-label={nombre} value={valor} onChange={e => onChange(e.target.value)} style={inputStyle}>{opciones.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></FieldGroup>
const Num = ({ nombre, valor, onChange }) => <FieldGroup label={nombre}><input aria-label={nombre} type="number" defaultValue={valor} onBlur={e => onChange(e.target.value)} style={inputStyle} /></FieldGroup>
// Impresoras de este puesto. Se guarda al tocar
export function Impresoras({ valor, onCambio }) {
  const [propio, setV] = useState(leerImpresoras), v = valor || propio
  const [medida, setMedida] = useState(() => ROLLOS.some(([a, b]) => a === v.etiqueta.ancho && b === v.etiqueta.alto) ? "" : "otra"), [otro, setOtro] = useState(![58, 80].includes(v.comprobante.ancho))
  const poner = (parte, c) => { const n = guardarImpresoras({ ...v, [parte]: { ...v[parte], ...c } }); setV(n); onCambio?.(n) }
  const c = v.comprobante, e = v.etiqueta, p = PLANCHAS[e.plancha]
  return <div>
    <p style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", marginTop: 0 }}>Se recuerda en este equipo. Cuando se abra la ventana de imprimir, elegí tu impresora: el navegador la recuerda para la próxima.</p>
    <b>Comprobante para el cliente</b>
    <div style={{ ...grilla, margin: "8px 0 18px" }}><Sel nombre="Tipo de impresora" valor={c.tipo} opciones={Object.entries(TIPOS)} onChange={tipo => poner("comprobante", { tipo })} />
      {c.tipo === "termica" && <Sel nombre="Ancho del rollo" valor={otro ? "otro" : c.ancho} opciones={[[58, "58 mm"], [80, "80 mm"], ["otro", "Otro ancho"]]} onChange={x => { setOtro(x === "otro"); if (x !== "otro") poner("comprobante", { ancho: x }) }} />}
      {c.tipo === "termica" && otro && <Num nombre="Ancho en mm" valor={c.ancho} onChange={ancho => poner("comprobante", { ancho })} />}
      {["laser", "tinta"].includes(c.tipo) && <><Sel nombre="Papel" valor={c.papel} opciones={Object.entries(HOJAS)} onChange={papel => poner("comprobante", { papel })} /><Sel nombre="Copias" valor={c.copias} opciones={[[2, "Cliente y taller"], [1, "Solo cliente"]]} onChange={copias => poner("comprobante", { copias })} /></>}</div>
    <b>Etiqueta para el equipo</b>
    <div style={{ ...grilla, marginTop: 8 }}><Sel nombre="Cómo la hacen" valor={e.tipo} opciones={Object.entries(TIPOS_ETIQUETA)} onChange={tipo => poner("etiqueta", { tipo })} />
      {e.tipo === "rollo" && <Sel nombre="Medida" valor={medida || `${e.ancho}x${e.alto}`} opciones={[...ROLLOS.map(([a, b]) => [`${a}x${b}`, `${a} × ${b} mm`]), ["otra", "Otra medida"]]} onChange={x => { setMedida(x === "otra" ? x : ""); if (x !== "otra") { const [ancho, alto] = x.split("x"); poner("etiqueta", { ancho, alto }) } }} />}
      {e.tipo === "rollo" && medida && <><Num nombre="Ancho de etiqueta (mm)" valor={e.ancho} onChange={ancho => poner("etiqueta", { ancho })} /><Num nombre="Alto de etiqueta (mm)" valor={e.alto} onChange={alto => poner("etiqueta", { alto })} /></>}
      {e.tipo === "hoja" && <Sel nombre="Hoja de etiquetas" valor={e.plancha} opciones={Object.entries(PLANCHAS).map(([k, x]) => [k, x.nombre])} onChange={plancha => poner("etiqueta", { plancha, lugar: 0 })} />}</div>
    {e.tipo === "hoja" && <div style={{ marginTop: 12 }}><div style={{ fontSize: 13, marginBottom: 6 }}>Tocá la primera etiqueta libre de la hoja. Avanza sola con cada impresión.</div><div style={{ display: "grid", gridTemplateColumns: `repeat(${p.cols},46px)`, gap: 4 }}>{Array.from({ length: p.cols * p.filas }, (_, i) => <button key={i} type="button" aria-label={`Etiqueta ${i + 1}`} aria-pressed={i === e.lugar} onClick={() => poner("etiqueta", { lugar: i })} style={{ ...ghostButtonStyle, padding: 4, height: 24, fontSize: 11, opacity: i < e.lugar ? .35 : 1, ...(i === e.lugar ? { background: C.accent, color: C.bg } : { color: C.text }) }}>{i + 1}</button>)}</div></div>}
    {e.tipo === "rollo" && <p style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>En la ventana de imprimir, elegí el mismo tamaño de papel y sin márgenes.</p>}
  </div>
}
