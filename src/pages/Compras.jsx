import { useState } from "react"
import { Empty } from "../components/common/Empty.jsx"
import { ControlRepuestos } from "../components/repuestos/ControlRepuestos.jsx"
import { NumInput } from "../components/common/NumInput.jsx"
import { DIAS_ALERTA } from "../config/areas.js"
import { diasDesde } from "../logic/areas.js"
import { comprasOrdenadas, cuandoHaceFalta } from "../logic/compras.js"
import { puede } from "../logic/acceso.js"
import { paraEntregar } from "../logic/taller.js"
import { deleteCompra, entregarRepuesto, recibirCompra, saveCompra } from "../services/comprasService.js"
import { C, cardStyle, dangerButtonStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { fmtDate } from "../utils/formatters.js"
import { textoError } from "../utils/errores.js"

const ETIQUETA = { "Pendiente": "🛒 Falta comprar", "Pedido": "🚚 En camino", "No se consigue": "🚫 No se consigue" }

export function Compras({ compras, setCompras, reps, ops, stock, reload, toast, perfil, turnos, pagos, entregas: repuestos }) {
  const [costos, setCostos] = useState({})
  const gestiona = puede(perfil, "compras")
  const entregas = paraEntregar(reps)
  const [pedido, setPedido] = useState({})
  const [ocupada, setOcupada] = useState(null)
  const filas = comprasOrdenadas(compras, { reps, turnos, pagos }), abiertas = filas.map(f => f.c)
  async function hacer(c, accion, aviso) {
    setOcupada(c.id)
    const { data, error } = await accion()
    setOcupada(null)
    if (error) { toast(textoError(error), "err"); return }
    toast(aviso)
    return data || true
  }
  async function marcar(c, estado, aviso) {
    const extra = estado === "Pedido" ? { proveedor: pedido[c.id]?.proveedor || c.proveedor || null, llega_el: pedido[c.id]?.llega_el || null } : {}
    const data = await hacer(c, () => saveCompra({ estado, ...extra }, c.id), aviso)
    if (data) setCompras(cs => cs.map(x => x.id === c.id ? data : x))
  }
  const poner = (c, k) => e => setPedido(p => ({ ...p, [c.id]: { ...p[c.id], [k]: e.target.value } }))
  const proveedores = [...new Set(compras.map(c => c.proveedor).filter(Boolean))]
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
      <div style={{ fontSize: 12, color: C.muted }}>{abiertas.filter(c => c.estado === "Pendiente").length} por comprar · {abiertas.filter(c => c.estado === "Pedido").length} en camino · {abiertas.filter(c => c.estado === "No se consigue").length} sin conseguir</div>
    </div>
    <datalist id="proveedores">{proveedores.map(p => <option key={p} value={p} />)}</datalist>
    {gestiona && <ControlRepuestos {...{ entregas: repuestos, reps, ops, stock, reload, toast }} />}
    {gestiona && entregas.length > 0 && <section style={{ ...cardStyle, borderColor: C.accent, marginBottom: 16 }}>
      <div style={{ fontWeight: 800, marginBottom: 8 }}>📦 Para entregarle al técnico ({entregas.length})</div>
      {entregas.map(r => <div key={r.id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 0", borderTop: `1px solid ${C.border}`, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 200 }}><b>{stock.find(s => s.id === r.stock_id)?.nombre || "Repuesto"}</b><div style={{ fontSize: 12, color: "#a3a9bf" }}>{r.nro_orden} · para {ops.find(o => o.id === r.operario_id)?.nombre || "sin asignar"}</div></div>
        <button style={primaryButtonStyle} disabled={ocupada === r.id} onClick={async () => { if (await hacer(r, () => entregarRepuesto(r.id), "Entregado y descontado del stock")) await reload() }}>Entregar</button>
      </div>)}
    </section>}
    {abiertas.length === 0 && <Empty icon="🛒" text="No hay nada para comprar" />}
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {filas.map(({ c, grupo, texto, quien, para }) => {
        const cuando = cuandoHaceFalta(para)
        const d = diasDesde(c.created_at)
        const tarde = d >= DIAS_ALERTA
        return <div key={c.id} style={{ ...cardStyle, padding: 14, borderColor: tarde ? C.danger : C.border, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{c.descripcion} {c.estado !== "Pendiente" && <span style={{ fontSize: 12, color: c.estado === "Pedido" ? "#7fb0ff" : "#ff8fa3" }}>{ETIQUETA[c.estado]}</span>}</div>
            <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}><b style={{ color: grupo === "comprar" ? "#35d07f" : grupo === "esperar" ? C.warn : "#a3a9bf" }}>{grupo === "comprar" ? "✓ " : grupo === "esperar" ? "✋ No comprar todavía: " : ""}{texto}</b>{quien && ` · ${quien}`}{cuando && <b style={{ color: cuando.urgente ? "#ff8fa3" : "#a3a9bf" }}> · {cuando.texto}</b>}{c.proveedor && ` · ${c.proveedor}`}{c.estado === "Pedido" && c.llega_el && ` · llega ${fmtDate(c.llega_el)}`} · <b style={{ color: tarde ? C.danger : C.muted }}>{d === 0 ? "hoy" : `hace ${d} día${d > 1 ? "s" : ""}`}</b></div>
          </div>
          {!gestiona ? <b style={{ fontSize: 12, color: C.warn }}>{ETIQUETA[c.estado]}</b> : <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {c.estado === "Pedido"
              ? <><NumInput aria-label="Costo por unidad" placeholder="Costo $" value={costos[c.id] || 0} onChange={v => setCostos(x => ({ ...x, [c.id]: v }))} style={{ width: 110 }} />
                <button style={primaryButtonStyle} disabled={ocupada === c.id} onClick={() => recibir(c)}>Llegó</button></>
              : <><input aria-label="Proveedor" list="proveedores" placeholder="Proveedor" onChange={poner(c, "proveedor")} style={{ ...inputStyle, width: 130 }} />
                <input aria-label="Llega el" title="¿Cuándo llega?" type="date" onChange={poner(c, "llega_el")} style={{ ...inputStyle, width: 140 }} />
                <button style={primaryButtonStyle} disabled={ocupada === c.id} onClick={() => marcar(c, "Pedido", "Marcada en camino")}>Ya lo pedí</button></>}
            {c.estado !== "No se consigue" && <button style={ghostButtonStyle} disabled={ocupada === c.id} onClick={() => marcar(c, "No se consigue", "Le avisamos al técnico")}>No se consigue</button>}
            <button style={{ ...dangerButtonStyle, padding: "9px 12px" }} aria-label="Quitar compra" onClick={() => borrar(c)}>✕</button>
          </div>}
        </div>
      })}
    </div>
  </div>
}
