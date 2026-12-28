import { enTrabajo } from "../../logic/areas.js"
import { falta, nombreCon } from "../../logic/presencia.js"
import { inputStyle } from "../../styles/theme.js"
// Lista de técnicos con cuántos equipos tiene cada uno, para repartir a conciencia
export function ElegirTecnico({ ops, reps, valor, onCambio, actual, vacio = "Elegí el técnico", style, ...resto }) {
  const carga = o => reps.filter(r => r.operario_id === o.id && enTrabajo(r)).length
  return <select {...resto} value={valor || ""} onChange={e => onCambio(e.target.value)} style={{ ...inputStyle, ...style }}>
    <option value="">{vacio}</option>{ops.map(o => <option key={o.id} value={o.id} disabled={falta(o)}>{nombreCon(o)} ({carga(o)}){o.id === actual ? " · la tiene ahora" : ""}</option>)}
  </select>
}
