import { useState } from "react"
import { C, ghostButtonStyle } from "../../styles/theme.js"
import { BuscadorModelo } from "./BuscadorModelo.jsx"
// El modelo se cargó mal en el ingreso: lo corrige recepción o administración, y queda en los movimientos
export function CorregirModelo({ r, guardarCambios }) {
  const [abierto, setAbierto] = useState(false)
  if (!abierto) return <button type="button" onClick={() => setAbierto(true)} style={{ background: "none", border: "none", padding: "4px 0", color: C.accent, font: "inherit", fontSize: 13, cursor: "pointer", textDecoration: "underline" }}>¿No es este modelo? Corregir</button>
  return <div style={{ margin: "8px 0" }}><BuscadorModelo marca="" modelo="" onElegir={async m => { if (await guardarCambios(r, { marca: m.marca, modelo: m.modelo }, `${r.nro_orden}: ahora es ${m.marca} ${m.modelo}`)) setAbierto(false) }} /><button type="button" style={{ ...ghostButtonStyle, marginTop: 6 }} onClick={() => setAbierto(false)}>Cancelar</button></div>
}
