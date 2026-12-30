import { useState } from "react"
import { puede } from "../../logic/acceso.js"
import { enTrabajo, estadosPara } from "../../logic/areas.js"
import { C, ghostButtonStyle } from "../../styles/theme.js"
// El equipo ya salió del taller y la orden quedó abierta: se cierra en dos toques, sin pasar por la reparación
export function YaNoEsta({ r, perfil, cambiarEstado, cancelarOrden, onListo }) {
  const [abierto, setAbierto] = useState(false), [ocupado, setOcupado] = useState(false)
  if (!enTrabajo(r) || !puede(perfil, "recepcion")) return null
  const boton = { ...ghostButtonStyle, color: C.text, padding: "10px 14px" }
  const hacer = fn => async () => { setOcupado(true); try { if (await fn()) onListo?.() } finally { setOcupado(false) } }
  if (!abierto) return <button type="button" style={boton} aria-label={`${r.nro_orden} ya no está en el taller`} onClick={() => setAbierto(true)}>📦 Ya no está en el taller</button>
  return <div role="group" aria-label={`Cómo salió ${r.nro_orden}`} style={{ flexBasis: "100%", background: C.surface2, borderRadius: 10, padding: 12 }}><b>¿Cómo salió del taller?</b>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
      {estadosPara(r, perfil).includes("Entregado") && <button type="button" style={boton} disabled={ocupado} onClick={hacer(() => cambiarEstado(r, "Entregado"))}>✅ Ya entregado y reparado</button>}
      <button type="button" style={boton} disabled={ocupado} onClick={hacer(() => cancelarOrden(r))}>🚪 Se lo llevó sin reparar</button>
      <button type="button" style={ghostButtonStyle} onClick={() => setAbierto(false)}>Cancelar</button></div></div>
}
