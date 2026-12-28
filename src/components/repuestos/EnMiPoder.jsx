import { useState } from "react"
import { demorado } from "../../logic/cierre.js"
import { diasDesde } from "../../logic/areas.js"
import { cerrarRepuesto } from "../../services/cajaService.js"
import { C, cardStyle, ghostButtonStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"

// Repuestos que tiene el técnico: por cada uno, ¿lo usó o lo devuelve?
export function EnMiPoder({ entregas, reps, reload, toast, titulo = "📦 Repuestos que tenés" }) {
  const [ocupado, setOcupado] = useState(false)
  if (!entregas.length) return null
  const alerta = entregas.some(e => demorado(e))
  async function cerrar(e, usado) {
    const motivo = usado ? null : prompt("¿Por qué no lo usaste? Ej: la falla es otra, es irreparable")?.trim()
    if (!usado && !motivo) return
    setOcupado(true)
    const { error } = await cerrarRepuesto(e.id, usado, motivo)
    if (!error) await reload()
    setOcupado(false)
    toast(error ? textoError(error) : usado ? "Uso confirmado" : "Llevalo a recepción: sigue a tu nombre hasta que lo reciban", error ? "err" : undefined)
  }
  return <section style={{ ...cardStyle, padding: 14, marginBottom: 16, borderColor: alerta ? C.danger : C.warn }}>
    <div style={{ fontWeight: 800, marginBottom: 6 }}>{alerta && "⚠️ "}{titulo} ({entregas.length})</div>
    {entregas.map(e => { const d = diasDesde(e.created_at); return <div key={e.id} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", borderTop: `1px solid ${C.border}`, padding: "8px 0" }}>
      <div style={{ flex: 1, minWidth: 180 }}><b>{e.repuesto}</b><div style={{ fontSize: 12, color: demorado(e) ? "#ff8fa3" : "var(--c-sub,#a3a9bf)" }}>{reps.find(r => r.id === e.reparacion_id)?.nro_orden || "Sin orden"} · {d ? `hace ${d} día${d > 1 ? "s" : ""}` : "hoy"}</div></div>
      {e.estado === "A devolver" ? <b style={{ color: C.warn, fontSize: 13 }}>↩️ Llevalo a recepción</b>
        : <><button style={primaryButtonStyle} disabled={ocupado} onClick={() => cerrar(e, true)}>✅ Lo usé</button><button style={{ ...ghostButtonStyle, color: C.text }} disabled={ocupado} onClick={() => cerrar(e, false)}>↩️ Lo devuelvo</button></>}
    </div> })}
  </section>
}
