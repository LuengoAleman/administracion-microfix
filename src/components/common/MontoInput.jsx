import { useLayoutEffect, useRef } from "react"
import { leerMonto } from "../../logic/cierre.js"
import { C, inputStyle } from "../../styles/theme.js"
const cifras = t => t.replace(/\D/g, "").length
// Plata en pesos enteros. Pone los puntos solo: así «45.000» nunca se guarda como 45, y un cero de más se ve
export function MontoInput({ value, onChange, style, ...rest }) {
  const caja = useRef(null), detras = useRef(null)
  // Al corregir en el medio, el cursor se queda donde estaba y no salta al final
  useLayoutEffect(() => {
    const e = caja.current
    if (detras.current === null || document.activeElement !== e) return
    let i = e.value.length
    while (i > 0 && cifras(e.value.slice(i)) < detras.current) i--
    e.setSelectionRange(i, i); detras.current = null
  })
  const cambiar = e => { detras.current = cifras(e.target.value.slice(e.target.selectionStart)); onChange(leerMonto(e.target.value) || 0) }
  return <><input ref={caja} type="text" inputMode="numeric" autoComplete="off" placeholder="0" value={Number(value) ? Math.round(Number(value)).toLocaleString("es-AR") : ""} onChange={cambiar} style={{ ...inputStyle, ...style }} {...rest} />
    {Number(value) >= 1000000 && <div role="status" style={{ color: C.warn, fontSize: 12, fontWeight: 700, marginTop: 4 }}>⚠️ Es más de un millón. ¿Está bien?</div>}</>
}
