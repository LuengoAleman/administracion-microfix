import { useEffect, useState } from "react"
import { leerMensajeros, mandarABuscar } from "../../services/viajesService.js"
import { C, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
import { FieldGroup } from "../common/FieldGroup.jsx"
// Pasar un repuesto al mensajero, con la dirección del proveedor si está cargada
export function MandarBuscar({ c, proveedores, viaje, reload, toast }) {
  const [f, setF] = useState({ direccion: viaje?.direccion || proveedores.find(p => p.nombre.toLowerCase() === (c.proveedor || "").toLowerCase())?.direccion || "", persona: viaje?.mensajero || "" }), [gente, setGente] = useState([])
  useEffect(() => { leerMensajeros().then(({ data }) => setGente(data || [])) }, [])
  async function mandar() { const { error } = await mandarABuscar(c.id, f.direccion, f.persona); if (error) return toast(textoError(error), "err"); toast("Quedó en Envíos"); reload() }
  return <div data-campos style={{ display: "flex", gap: 10, alignItems: "end", flexWrap: "wrap", marginTop: 12 }}>
    <FieldGroup label="¿Dónde se busca?"><input aria-label="Dirección del proveedor" value={f.direccion} maxLength={200} onChange={e => setF({ ...f, direccion: e.target.value })} placeholder="Calle, número y localidad" style={{ ...inputStyle, width: 250 }} /></FieldGroup>
    <FieldGroup label="¿Quién va?"><select aria-label="Quién va" value={f.persona} onChange={e => setF({ ...f, persona: e.target.value })} style={{ ...inputStyle, width: 190 }}><option value="">El primero que pueda</option>{gente.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}</select></FieldGroup>
    <button data-principal style={primaryButtonStyle} onClick={mandar}>{viaje ? "Cambiar" : "Mandar a buscar"}</button>{viaje && <span style={{ color: C.accent, fontSize: 13 }}>Ya está en Envíos: {viaje.mensajero_nombre || "sin asignar"}</span>}</div>
}
