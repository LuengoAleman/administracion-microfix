import { useState } from "react"
import { conMonto } from "../../logic/cierre.js"
import { C, ghostButtonStyle, primaryButtonStyle } from "../../styles/theme.js"
import { MontoInput } from "../common/MontoInput.jsx"
// Carga el valor de una orden que entró sin precio
export function PonerPrecio({ r, guardarCambios }) {
  const [abierto, setAbierto] = useState(false)
  const [monto, setMonto] = useState(0)
  const [ocupado, setOcupado] = useState(false)
  if (!abierto) return <button type="button" style={{ ...ghostButtonStyle, color: C.warn, borderColor: C.warn, fontWeight: 800 }} onClick={() => setAbierto(true)}>💲 Sin precio: cargar</button>
  return <form data-campos style={{ display: "flex", gap: 6, justifyContent: "flex-end", flexWrap: "wrap" }} onSubmit={async e => { e.preventDefault(); if (!monto || ocupado) return; setOcupado(true); await guardarCambios(r, conMonto(r, monto), `${r.nro_orden}: precio cargado`); setOcupado(false) }}>
    <MontoInput autoFocus aria-label={`Precio de ${r.nro_orden}`} value={monto} onChange={setMonto} style={{ width: 130, fontSize: 16 }} />
    <button style={{ ...primaryButtonStyle, opacity: monto ? 1 : .5 }} disabled={!monto || ocupado}>Guardar</button>
    <button type="button" style={ghostButtonStyle} onClick={() => setAbierto(false)}>Cancelar</button>
  </form>
}
