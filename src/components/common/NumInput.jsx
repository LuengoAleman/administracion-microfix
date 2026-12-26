import { inputStyle } from "../../styles/theme.js"
// Muestra vacío cuando vale 0, así no hay que borrar el cero para escribir.
export function NumInput({ value, onChange, style, ...rest }) {
  return <input type="number" inputMode="decimal" min="0" placeholder="0" value={Number(value) === 0 ? "" : value} onChange={e => onChange(e.target.value)} style={{ ...inputStyle, ...style }} {...rest} />
}
