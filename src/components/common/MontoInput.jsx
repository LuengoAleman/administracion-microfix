import { leerMonto } from "../../logic/cierre.js"
import { inputStyle } from "../../styles/theme.js"
// Plata en pesos enteros. Pone los puntos solo: así «45.000» nunca se guarda como 45
export function MontoInput({ value, onChange, style, ...rest }) {
  return <input type="text" inputMode="numeric" autoComplete="off" placeholder="Escribí el monto" value={Number(value) ? Number(value).toLocaleString("es-AR") : ""} onChange={e => onChange(leerMonto(e.target.value) || 0)} style={{ ...inputStyle, ...style }} {...rest} />
}
