import { useEffect, useState } from "react"
import { costosDe } from "../../services/proveedoresService.js"
import { C, ghostButtonStyle } from "../../styles/theme.js"
import { fmtMoney } from "../../utils/formatters.js"
import { AutoInput } from "../common/AutoInput.jsx"
import { FieldGroup } from "../common/FieldGroup.jsx"
import { MontoInput } from "../common/MontoInput.jsx"

// Cuánto cuesta el repuesto y a quién se le compra: se elige de las listas o se escribe a mano
export function CostoRepuesto({ tipo, marca, modelo, costo, proveedor, valor = 0, onCambio }) {
  const [lista, setLista] = useState([])
  useEffect(() => {
    let vigente = true
    setLista([])
    if (tipo && modelo) costosDe(tipo, marca, modelo).then(({ data }) => vigente && setLista(data || []))
    return () => { vigente = false }
  }, [tipo, marca, modelo])
  const conPrecio = lista.filter(x => Number(x.costo) > 0), nombres = [...new Set(lista.map(x => x.proveedor))]
  const gris = { fontSize: 13, color: "var(--c-sub,#a3a9bf)" }
  return <div role="group" aria-label="Costo del repuesto y proveedor" style={{ gridColumn: "1/-1" }}>
    {conPrecio.length > 0 ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10, maxHeight: 280, overflowY: "auto" }}>{conPrecio.map((x, i) => {
      const si = Number(costo) === Number(x.costo) && proveedor === x.proveedor
      return <button key={i} type="button" aria-pressed={si} onClick={() => onCambio({ costo_pieza: Number(x.costo), proveedor_pieza: x.proveedor })} style={{ ...ghostButtonStyle, color: C.text, textAlign: "left", ...(si ? { borderColor: C.accent, background: C.surface2 } : {}) }}><b>{x.proveedor}: {fmtMoney(x.costo)}</b><div style={{ ...gris, fontSize: 12 }}>{[x.modelo && x.modelo.toLowerCase() !== String(modelo).toLowerCase() && x.modelo, x.calidad, new Date(x.actualizado).toLocaleDateString("es-AR", { day: "numeric", month: "numeric" })].filter(Boolean).join(" · ")}</div></button>
    })}</div> : tipo && modelo && <div style={{ ...gris, marginBottom: 8 }}>Ningún proveedor tiene precio cargado para este repuesto. Escribilo y queda para la próxima.</div>}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12 }}>
      <FieldGroup label="Costo del repuesto ($)"><MontoInput aria-label="Costo del repuesto" value={costo} onChange={v => onCambio({ costo_pieza: v })} /></FieldGroup>
      <FieldGroup label="Proveedor"><AutoInput aria-label="Proveedor del repuesto" maxLength={60} value={proveedor || ""} onChange={v => onCambio({ proveedor_pieza: v })} options={nombres} placeholder="Elegí o escribí otro" /></FieldGroup>
    </div>
    {Number(valor) > 0 && Number(costo) > Number(valor) && <div style={{ color: C.warn, fontSize: 13, marginTop: 6, fontWeight: 700 }}>⚠️ El repuesto cuesta más de lo que se le cobra al cliente.</div>}
  </div>
}
