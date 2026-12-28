import { C } from "../../styles/theme.js"
import { fmtMoney } from "../../utils/formatters.js"
// Todo lo que se paga, antes de pagar
export function Cuenta({ x, envio, op, sinPrecio }) {
  const fila = (a, b, fuerte) => <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "4px 0", fontWeight: fuerte ? 800 : 400 }}><span>{a}</span><span style={{ textAlign: "right" }}>{b}</span></div>
  return <div aria-label="Detalle del valor" style={{ borderTop: `1px solid ${C.border}`, marginTop: 10, paddingTop: 10, fontSize: 14 }}>
    {fila("Reparación, repuesto y colocación", x.precio > 0 ? fmtMoney(x.precio) : "Te lo confirmamos")}
    {x.extra > 0 && fila("⚡ Servicio express", fmtMoney(x.extra))}
    {envio && fila("Retiro y entrega", `Sin cargo hasta ${Number(op.retiro_km)} km`)}
    {x.precio > 0 && !sinPrecio && fila("Total aproximado", fmtMoney(x.total), true)}
    {x.sena > 0 && <div style={{ color: C.accent }}>{fila(`Seña para confirmar${x.pct ? ` (${x.pct}%)` : ""}`, fmtMoney(x.sena), true)}</div>}
    {x.sena > 0 && x.resto > 0 && <div style={{ color: "var(--c-sub,#a3a9bf)" }}>{fila("Al retirarlo", fmtMoney(x.resto))}</div>}
  </div>
}
