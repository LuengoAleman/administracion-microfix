import { useState } from "react"
import { Empty } from "../components/common/Empty.jsx"
import { NumInput } from "../components/common/NumInput.jsx"
import { DIAS_ALERTA } from "../config/areas.js"
import { diasDesde } from "../logic/areas.js"
import { deleteCompra, recibirCompra, saveCompra } from "../services/comprasService.js"
import { C, cardStyle, dangerButtonStyle, ghostButtonStyle, primaryButtonStyle } from "../styles/theme.js"
import { textoError } from "../utils/errores.js"

export function Compras({ compras, setCompras, reps, reload, toast, admin }) {
  const [costos, setCostos] = useState({})
  const [ocupada, setOcupada] = useState(null)
  const abiertas = compras.filter(c => c.estado !== "Recibido")
  async function hacer(c, accion, aviso) {
    setOcupada(c.id)
    const { data, error } = await accion()
    setOcupada(null)
    if (error) { toast(textoError(error), "err"); return }
    toast(aviso)
    return data || true
  }
  async function pedir(c) {
    const data = await hacer(c, () => saveCompra({ estado: "Pedido" }, c.id), "Marcada como pedida")
    if (data) setCompras(cs => cs.map(x => x.id === c.id ? data : x))
  }
  async function recibir(c) {
    if (await hacer(c, () => recibirCompra(c.id, Number(costos[c.id]) || null), "Recibido: ya está en stock")) await reload()
  }
  async function borrar(c) {
    if (!confirm("¿Quitar esta compra de la lista?")) return
    if (await hacer(c, () => deleteCompra(c.id), "Compra quitada")) setCompras(cs => cs.filter(x => x.id !== c.id))
  }
  return <div>
    <div style={{ marginBottom: 18 }}>
      <div style={{ fontSize: 20, fontWeight: 800 }}>🛒 Compras</div>
      <div style={{ fontSize: 12, color: C.muted }}>{abiertas.filter(c => c.estado === "Pendiente").length} por comprar · {abiertas.filter(c => c.estado === "Pedido").length} en camino</div>
    </div>
    {abiertas.length === 0 && <Empty icon="🛒" text="No hay nada para comprar" />}
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {abiertas.map(c => {
        const rep = reps.find(r => r.id === c.reparacion_id)
        const d = diasDesde(c.created_at)
        const tarde = d >= DIAS_ALERTA
        return <div key={c.id} style={{ ...cardStyle, padding: 14, borderColor: tarde ? C.danger : C.border, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{c.descripcion}</div>
            <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{rep ? `Para ${rep.nro_orden} · ${rep.cliente_nombre}` : "Para reponer stock"} · <b style={{ color: tarde ? C.danger : C.muted }}>{d === 0 ? "hoy" : `hace ${d} día${d > 1 ? "s" : ""}`}</b></div>
          </div>
          {!admin ? <span style={{ fontSize: 12, color: C.muted }}>{c.estado === "Pedido" ? "En camino" : "Pedido a administración"}</span> : c.estado === "Pendiente"
            ? <button style={primaryButtonStyle} disabled={ocupada === c.id} onClick={() => pedir(c)}>Ya lo pedí</button>
            : <><NumInput aria-label="Costo por unidad" placeholder="Costo $" value={costos[c.id] || 0} onChange={v => setCostos(x => ({ ...x, [c.id]: v }))} style={{ width: 120 }} />
              <button style={primaryButtonStyle} disabled={ocupada === c.id} onClick={() => recibir(c)}>Llegó</button></>}
          {admin && <button style={{ ...dangerButtonStyle, ...ghostButtonStyle, padding: "9px 12px" }} aria-label="Quitar compra" onClick={() => borrar(c)}>✕</button>}
        </div>
      })}
    </div>
  </div>
}
