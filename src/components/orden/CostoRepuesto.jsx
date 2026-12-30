import { useEffect, useState } from "react"
import { nombreCalidad, porVersion, versionDe, versionesDe } from "../../logic/proveedores.js"
import { costosDe } from "../../services/proveedoresService.js"
import { C, ghostButtonStyle } from "../../styles/theme.js"
import { fmtMoney } from "../../utils/formatters.js"
import { AutoInput } from "../common/AutoInput.jsx"
import { FieldGroup } from "../common/FieldGroup.jsx"
import { MontoInput } from "../common/MontoInput.jsx"

const COLOR = { "OLED": "#35d07f", "Incell (LCD)": "#7fb0ff", "Original": C.accent, "Ampsentrix": "#35d07f", "JCID": "#7fb0ff", "Maximus": "#c9a6ff", "Foxconn": "#ffb347" }
// Cuánto cuesta el repuesto y a quién se le compra: se elige de las listas o se escribe a mano
export function CostoRepuesto({ tipo, marca, modelo, costo, proveedor, calidad, valor = 0, onCambio }) {
  const [lista, setLista] = useState([])
  useEffect(() => {
    let vigente = true
    setLista([])
    if (tipo && modelo) costosDe(tipo, marca, modelo).then(({ data }) => vigente && setLista(data || []))
    return () => { vigente = false }
  }, [tipo, marca, modelo])
  const conPrecio = lista.filter(x => Number(x.costo) > 0), nombres = [...new Set(lista.map(x => x.proveedor))]
  const versiones = versionesDe(tipo), grupos = porVersion(tipo, conPrecio), actual = versionDe(tipo, calidad)
  const gris = { fontSize: 13, color: "var(--c-sub,#a3a9bf)" }
  return <div role="group" aria-label="Costo del repuesto y proveedor" style={{ gridColumn: "1/-1" }}>
    {conPrecio.length > 0 ? <div style={{ marginBottom: 10, maxHeight: 340, overflowY: "auto" }}>{grupos.map(gr => <div key={gr.version} role="group" aria-label={gr.titulo || "Precios"} style={{ marginBottom: 10 }}>
      {gr.titulo && <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6, color: COLOR[gr.version] || C.warn }}>{gr.titulo}</div>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{gr.precios.map((x, i) => {
        const cal = nombreCalidad(x.calidad), si = Number(costo) === Number(x.costo) && proveedor === x.proveedor && (calidad || "") === cal
        return <button key={i} type="button" aria-pressed={si} onClick={() => onCambio({ costo_pieza: Number(x.costo), proveedor_pieza: x.proveedor, calidad_pieza: cal })} style={{ ...ghostButtonStyle, color: C.text, textAlign: "left", ...(si ? { borderColor: C.accent, background: C.surface2 } : {}) }}><b>{x.proveedor}: {fmtMoney(x.costo)}</b><div style={{ ...gris, fontSize: 12 }}>{[x.modelo && x.modelo.toLowerCase() !== String(modelo).toLowerCase() && x.modelo, x.calidad, new Date(x.actualizado).toLocaleDateString("es-AR", { day: "numeric", month: "numeric" })].filter(Boolean).join(" · ")}</div></button>
      })}</div></div>)}</div> : tipo && modelo && <div style={{ ...gris, marginBottom: 8 }}>Ningún proveedor tiene precio cargado para este repuesto. Escribilo y queda para la próxima.</div>}
    {versiones && <div role="group" aria-label={versiones.pregunta} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}><span style={{ fontSize: 13 }}>{versiones.pregunta}</span>{versiones.lista.map(([t]) => { const si = actual === t, color = COLOR[t] || C.accent; return <button key={t} type="button" aria-pressed={si} onClick={() => onCambio({ calidad_pieza: si ? "" : t })} style={{ ...ghostButtonStyle, padding: "8px 12px", color: si ? color : C.text, borderColor: si ? color : C.border, fontWeight: si ? 800 : 500 }}>{si && "✓ "}{t}</button> })}</div>}
    {versiones && <div style={{ ...gris, marginBottom: 10 }}>El cliente ve esto en su presupuesto. El costo y el proveedor, no.</div>}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12 }}>
      <FieldGroup label="Costo del repuesto ($)"><MontoInput aria-label="Costo del repuesto" value={costo} onChange={v => onCambio({ costo_pieza: v })} /></FieldGroup>
      <FieldGroup label="Proveedor"><AutoInput aria-label="Proveedor del repuesto" maxLength={60} value={proveedor || ""} onChange={v => onCambio({ proveedor_pieza: v })} options={nombres} placeholder="Elegí o escribí otro" /></FieldGroup>
    </div>
    {Number(valor) > 0 && Number(costo) > Number(valor) && <div style={{ color: C.warn, fontSize: 13, marginTop: 6, fontWeight: 700 }}>⚠️ El repuesto cuesta más de lo que se le cobra al cliente.</div>}
  </div>
}
