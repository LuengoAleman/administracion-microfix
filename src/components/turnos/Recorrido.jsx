import { useState } from "react"
import { estadoTexto } from "../../config/catalogs.js"
import { leerEnvio, mapa, recorridos, rutaCompleta } from "../../logic/envios.js"
import { entregasEnvio, updateTurno } from "../../services/turnosService.js"
import { C, cardStyle, ghostButtonStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
import { fmtFranja, waLink } from "../../utils/formatters.js"

// Retiros y entregas juntos por franja, para salir una sola vez
export function Recorrido({ turnos, setTurnos, reps, ingresarTurno, cambiarEstado, toast, viajes = [], setTab }) {
  const [ocupado, setOcupado] = useState(null)
  const salidas = recorridos(turnos, reps)
  if (!salidas.length) return null
  async function posponer(t) {
    setOcupado(t.id)
    const { data: l, error: e } = await entregasEnvio(Math.max(new Date(t.entrega_hasta).getTime(), Date.now()))
    const n = l?.[0], { data, error } = n ? await updateTurno(t.id, { entrega_desde: n.desde, entrega_hasta: n.hasta }) : { error: e || { message: "No hay otra franja libre" } }
    setOcupado(null)
    if (error) return toast(textoError(error), "err")
    setTurnos(ts => ts.map(x => x.id === t.id ? data : x)); toast("Entrega cambiada")
    if (t.cliente_tel) window.open(waLink(t.cliente_tel, `Hola ${t.cliente_nombre}! Te llevamos tu ${t.modelo} el *${fmtFranja(n.desde, n.hasta)}*. Disculpá el cambio.`), "_blank")
  }
  return <section style={{ marginBottom: 20 }}><h2 style={{ fontSize: 14, margin: "0 0 8px" }}>🛵 Recorridos</h2>
    {salidas.map(s => <div key={s.desde} style={{ ...cardStyle, padding: 14, marginBottom: 8, borderColor: s.atrasado ? C.danger : C.border }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}><b style={{ flex: 1, minWidth: 200, color: s.atrasado ? "#ff8fa3" : C.accent }}>{s.atrasado && "⚠️ Atrasado: "}{fmtFranja(s.desde, s.hasta)}</b>{s.paradas.length > 1 && <a href={rutaCompleta(s.paradas)} target="_blank" rel="noreferrer" style={{ ...ghostButtonStyle, textDecoration: "none" }}>🗺️ Ruta con {s.paradas.length} paradas</a>}</div>
      {s.paradas.map(({ t, que, rep, lista }) => <div key={t.id + que} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", borderTop: `1px solid ${C.border}`, padding: "9px 0", marginTop: 8 }}>
        <div style={{ flex: 1, minWidth: 210 }}><b>{que === "retiro" ? "📤 Retirar" : "📥 Entregar"}</b> {t.marca} {t.modelo} · {t.cliente_nombre}<div style={{ fontSize: 13 }}><a href={mapa(leerEnvio(t.retiro).direccion)} target="_blank" rel="noreferrer" style={{ color: C.accent }}>{leerEnvio(t.retiro).direccion} ↗</a></div>
          {que === "entrega" && <div style={{ fontSize: 13, fontWeight: 700, color: lista ? "#35d07f" : C.warn }}>{lista ? "✓ Listo para llevar" : `Todavía no: ${rep ? estadoTexto(rep.estado) : "no ingresó"}`}</div>}</div>
        {que === "retiro" ? <><button style={primaryButtonStyle} onClick={() => setTab("envios")}>📷 Retirar con fotos</button><button style={ghostButtonStyle} onClick={() => ingresarTurno(t)}>Cargar a mano</button></> : <>{viajes.some(v => v.turno_id === t.id && v.tipo === "entrega") ? <button style={primaryButtonStyle} onClick={() => setTab("envios")}>📷 Entregar con fotos</button> : lista && <button style={primaryButtonStyle} onClick={() => cambiarEstado(rep, "Listo para retirar")}>Pasárselo al mensajero</button>}<button style={ghostButtonStyle} disabled={ocupado === t.id} onClick={() => posponer(t)}>Pasar a la próxima</button></>}
      </div>)}
    </div>)}</section>
}
