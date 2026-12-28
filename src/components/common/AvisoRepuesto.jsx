import { C } from "../../styles/theme.js"
const VISTA = {
  hay: i => ["🟢", "#35d07f", `Hay stock: ${i.item.nombre} (${i.libres} libres). Se reserva para esta orden.`],
  ultima: i => ["🟡", C.warn, `Última unidad: ${i.item.nombre}. Se reserva y se pide reposición a Compras.`],
  comprar: i => ["🔴", C.danger, `No hay stock: ${i.descripcion}. Al guardar pasa a Compras.`],
  faltan_datos: () => ["🔵", "#7fb0ff", "Completá el modelo para ver si hay repuesto."],
  no_lleva: () => ["🔵", "#7fb0ff", "Esta reparación no pide repuesto."],
}
export function AvisoRepuesto({ info, form, onCambio, oculto }) {
  if (oculto || !form.tipo) return null
  const [icono, color, texto] = form.stock_descontado ? ["✔️", C.muted, "El repuesto ya se descontó del stock."] : VISTA[info.estado](info)
  return <div role="status" style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", border: `1px solid ${color}`, borderRadius: 8, padding: "10px 14px", marginBottom: 12, fontSize: 13 }}>
    <span style={{ flex: 1, minWidth: 220, color, fontWeight: 700 }}>{icono} {texto}</span>
    {!form.stock_descontado && <label style={{ color: C.muted, fontSize: 12, display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}>
      <input type="checkbox" checked={!!form.sin_repuesto} onChange={e => onCambio(e.target.checked)} /> No lleva repuesto o lo trae el cliente
    </label>}
  </div>
}
