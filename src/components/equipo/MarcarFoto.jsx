import { useRef, useState } from "react"
import { armarMarca, colorMarca, TIPOS_MARCA } from "../../logic/marcas.js"
import { C, ghostButtonStyle, inputStyle } from "../../styles/theme.js"

// Foto con los daños encima. Sin onCambio es solo para mirar.
export function MarcarFoto({ src, alt, marcas = [], onCambio }) {
  const [tipos, setTipos] = useState(["Roto"])
  const [detalle, setDetalle] = useState("")
  // Después de marcar, tocar un daño empieza una elección nueva; mientras tanto se suman
  const [usada, setUsada] = useState(false)
  const tipo = tipos.join(" + "), nota = tipos.includes("Otro") ? detalle.trim() : ""
  const alternar = t => { if (usada) { setUsada(false); setDetalle(""); return setTipos([t]) } setTipos(l => !l.includes(t) ? [...l, t] : l.length > 1 ? l.filter(x => x !== t) : l) }
  const [trazo, setTrazo] = useState(null)
  const marco = useRef(null)
  const punto = e => { const r = marco.current.getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) } }
  const cambiar = (i, n) => onCambio(marcas.map((m, j) => j === i ? { ...m, nota: n } : m))
  const visibles = trazo ? [...marcas, armarMarca(trazo.a, trazo.b, tipo, nota)] : marcas
  return <div>
    {onCambio && <><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", marginBottom: 6 }}>Elegí uno o varios daños y tocá la foto. Para una zona grande, arrastrá.</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>{Object.entries(TIPOS_MARCA).map(([t, color]) => <button key={t} type="button" aria-pressed={tipos.includes(t)} onClick={() => alternar(t)} style={{ ...ghostButtonStyle, padding: "8px 11px", color: tipos.includes(t) ? C.bg : color, borderColor: color, background: tipos.includes(t) ? color : "transparent", fontWeight: 700 }}>{t}</button>)}</div>
      {tipos.includes("Otro") && <input aria-label="Detalle del daño" value={detalle} maxLength={80} onChange={e => { setDetalle(e.target.value); setUsada(false) }} placeholder="¿Qué es? Escribilo y después tocá la foto" style={{ ...inputStyle, marginBottom: 8 }} />}
      <div style={{ fontSize: 13, marginBottom: 8 }}>Vas a marcar: <b style={{ color: colorMarca(tipo) }}>{tipo}{nota && ` (${nota})`}</b></div></>}
    <div ref={marco} data-marco style={{ position: "relative", display: "inline-block", maxWidth: "100%", lineHeight: 0, touchAction: onCambio ? "none" : "auto", cursor: onCambio ? "crosshair" : "default", userSelect: "none" }}
      onPointerDown={onCambio && (e => { if (marcas.length >= 30) return; e.currentTarget.setPointerCapture(e.pointerId); const a = punto(e); setTrazo({ a, b: a }) })}
      onPointerMove={onCambio && (e => trazo && setTrazo({ ...trazo, b: punto(e) }))}
      onPointerUp={onCambio && (e => { if (!trazo) return; onCambio([...marcas, armarMarca(trazo.a, punto(e), tipo, nota)]); setTrazo(null); setUsada(true) })}
      onPointerCancel={onCambio && (() => setTrazo(null))}>
      <img src={src} alt={alt} draggable={false} style={{ maxWidth: "100%", maxHeight: "60vh", borderRadius: 10, display: "block" }} />
      {visibles.map((m, i) => <div key={i} style={{ position: "absolute", left: `${m.x * 100}%`, top: `${m.y * 100}%`, width: `${m.w * 100}%`, height: `${m.h * 100}%`, border: `3px solid ${colorMarca(m.tipo)}`, borderRadius: "50%", boxSizing: "border-box", boxShadow: "0 0 0 1.5px rgba(0,0,0,.7), inset 0 0 0 1.5px rgba(0,0,0,.7)", pointerEvents: "none" }}>
        <b style={{ position: "absolute", top: -9, left: -9, width: 20, height: 20, lineHeight: "20px", textAlign: "center", borderRadius: "50%", background: colorMarca(m.tipo), color: "#000", fontSize: 12, boxShadow: "0 0 0 1.5px #000" }}>{i + 1}</b></div>)}
    </div>
    {marcas.length > 0 && <ol style={{ listStyle: "none", padding: 0, margin: "8px 0 0" }}>{marcas.map((m, i) => <li key={i} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 6 }}>
      <b style={{ color: colorMarca(m.tipo), minWidth: 92, fontSize: 13 }}>{i + 1}. {m.tipo}</b>
      {onCambio ? <><input aria-label={`Detalle de la marca ${i + 1}`} value={m.nota || ""} maxLength={80} onChange={e => cambiar(i, e.target.value)} placeholder={m.tipo.includes("Otro") ? "¿Qué es?" : "Detalle (opcional)"} style={{ ...inputStyle, flex: 1, minWidth: 130 }} /><button type="button" aria-label={`Quitar marca ${i + 1}`} onClick={() => onCambio(marcas.filter((_, j) => j !== i))} style={{ ...ghostButtonStyle, padding: "8px 11px" }}>✕</button></> : <span style={{ fontSize: 13 }}>{m.nota}</span>}
    </li>)}</ol>}
  </div>
}
