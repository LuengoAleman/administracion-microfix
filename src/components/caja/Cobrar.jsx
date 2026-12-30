import { useState } from "react"
import { MEDIOS, saldoDe } from "../../logic/cierre.js"
import { registrarCaja } from "../../services/cajaService.js"
import { C, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
import { fmtMoney } from "../../utils/formatters.js"
import { MontoInput } from "../common/MontoInput.jsx"
export function Cobrar({ r, pagos, reload, toast, cambiarEstado, onCerrar }) {
  const saldo = saldoDe(r, pagos)
  const [monto, setMonto] = useState(saldo)
  const [medio, setMedio] = useState("Efectivo")
  const [ocupado, setOcupado] = useState(false)
  async function cobrar(entregar) {
    if (Number(monto) > saldo && !confirm(`Es más que el saldo (${fmtMoney(saldo)}). ¿Cobrar igual?`)) return
    setOcupado(true)
    const { error } = await registrarCaja({ monto, medio, concepto: `${r.nro_orden} · ${r.cliente_nombre}`, reparacion: r.id })
    if (error) { setOcupado(false); return toast(textoError(error), "err") }
    toast(`Cobrado ${fmtMoney(monto)}`); await reload()
    if (entregar) await cambiarEstado(r, "Entregado", true)
    onCerrar()
  }
  return <div data-campos style={{ marginTop: 12, padding: 14, background: C.surface2, borderRadius: 10, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
    <div style={{ minWidth: 170 }}>Total {fmtMoney(r.precio_total)} · pagó {fmtMoney(pagos[r.id] || 0)}<div style={{ fontWeight: 800, fontSize: 18, color: C.accent }}>Saldo {fmtMoney(saldo)}</div></div>
    <MontoInput aria-label="Monto a cobrar" value={monto} onChange={setMonto} style={{ width: 130, fontSize: 16 }} />
    <select aria-label="Medio de pago" value={medio} onChange={e => setMedio(e.target.value)} style={{ ...inputStyle, width: 150 }}>{MEDIOS.map(m => <option key={m}>{m}</option>)}</select>
    <button data-principal style={primaryButtonStyle} disabled={ocupado || !Number(monto)} onClick={() => cobrar(false)}>Cobrar</button>
    {["Listo", "Sin solución", "Listo para retirar", "Cliente notificado"].includes(r.estado) && Number(monto) >= saldo && <button style={{ ...ghostButtonStyle, color: C.accent, borderColor: C.accent }} disabled={ocupado || !Number(monto)} onClick={() => cobrar(true)}>Cobrar y entregar</button>}
    <button style={ghostButtonStyle} onClick={onCerrar}>Cerrar</button>
  </div>
}
