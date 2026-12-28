import { compraAbierta } from "../../logic/compras.js"
import { ordenUrgente, primeroUrgente } from "../../logic/urgencia.js"
import { DatoUrgente, ROJO, Urgente } from "../urgente/Urgente.jsx"
import { AREAS, DIAS_ALERTA } from "../../config/areas.js"
import { estadoTexto } from "../../config/catalogs.js"
import { areaDe, diasDesde, diasEnArea, estaActiva, estaDemorada, estadosPara } from "../../logic/areas.js"
import { C, inputStyle } from "../../styles/theme.js"

const mini = { ...inputStyle, padding: "4px 6px", fontSize: 11 }
const dias = n => n === 0 ? "hoy" : n === 1 ? "1 día" : `${n} días`

function Columna({ titulo, icono, color, cantidad, demoradas, gente, solida, onClick, children }) {
  const alerta = demoradas > 0
  return <section aria-label={titulo} style={{ background: C.surface, border: `1px solid ${alerta ? C.danger : C.border}`, borderTop: `4px solid ${color}`, borderRadius: 12, minWidth: 210, flex: "1 0 210px", display: "flex", flexDirection: "column" }}>
    <header onClick={onClick} style={{ padding: "12px 12px 10px", borderBottom: `1px solid ${C.border}`, cursor: onClick ? "pointer" : "default", background: solida ? color : "transparent", color: solida ? C.bg : C.text }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ flex: 1, fontWeight: 800, fontSize: 13, color: solida ? C.bg : color }}>{icono} {titulo}</div>
        <div style={{ fontSize: 26, lineHeight: 1, fontWeight: 900, padding: "4px 10px", borderRadius: 8, background: alerta ? C.danger : solida ? "transparent" : C.surface2, color: alerta ? "#fff" : solida ? C.bg : C.text }}>{cantidad}</div>
      </div>
      <div style={{ fontSize: 11, marginTop: 4, color: solida ? "#3a4154" : C.muted }}>{gente}{alerta && <b style={{ color: solida ? "#c4002b" : C.danger }}> · {demoradas} con demora</b>}</div>
    </header>
    <div style={{ padding: 8, display: "flex", flexDirection: "column", gap: 8, maxHeight: 460, overflowY: "auto" }}>{children}</div>
  </section>
}

function Tarjeta({ r, op, compra, cambiarArea, cambiarEstado, perfil }) {
  const tarde = estaDemorada(r), urge = ordenUrgente(r)
  return <article style={{ background: tarde ? "rgba(255,77,109,.14)" : C.surface2, border: `${urge ? 2 : 1}px solid ${urge ? ROJO : tarde ? C.danger : C.border}`, borderRadius: 8, padding: 10, fontSize: 12 }}>
    {urge && <div style={{ marginBottom: 6 }}><Urgente x={r} /><DatoUrgente x={r} /></div>}
    <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
      <b>{r.nro_orden}</b>
      <b style={{ color: tarde ? "#ff8fa3" : C.muted }}>{tarde && "⏰ "}{dias(diasEnArea(r))}</b>
    </div>
    <div style={{ fontWeight: 700, fontSize: 13, marginTop: 3 }}>{r.marca} {r.modelo}</div>
    <div style={{ color: C.muted }}>{r.tipo} · {r.cliente_nombre}</div>
    <div style={{ marginTop: 3, color: op ? C.text : C.warn }}>👤 {op?.nombre || "Sin asignar"}</div>
    {compra && <div style={{ marginTop: 3, fontWeight: 700, color: C.warn }}>🛒 {compra.estado === "Pedido" ? "Repuesto en camino" : compra.estado === "No se consigue" ? "No se consigue" : "Falta comprar repuesto"}</div>}
    {r.estado === "Presupuestado" && <div style={{ marginTop: 3, fontWeight: 700, color: r.presupuesto_estado === "Rechazado" ? "#ff8fa3" : "#7fb0ff" }}>{r.presupuesto_estado === "Rechazado" ? "❌ No aceptó: devolver" : "⏳ Espera respuesta del cliente"}</div>}
    <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
      <select aria-label={`Estado de ${r.nro_orden}`} value={r.estado} onChange={e => cambiarEstado(r, e.target.value)} style={mini}>{estadosPara(r, perfil).map(e => <option key={e} value={e}>{estadoTexto(e)}</option>)}</select>
      <select aria-label={`Área de ${r.nro_orden}`} value={areaDe(r)} onChange={e => cambiarArea(r, e.target.value)} style={mini}>{AREAS.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}</select>
    </div>
  </article>
}

const Vacia = () => <div style={{ color: C.muted, fontSize: 12, textAlign: "center", padding: "18px 0" }}>Sin pendientes</div>

export function Tablero({ reps, ops, compras, setTab, cambiarArea, cambiarEstado, perfil }) {
  const abiertas = compras.filter(compraAbierta)
  const tarde = c => diasDesde(c.created_at) >= DIAS_ALERTA
  const columnas = AREAS.map(a => {
    const ordenes = reps.filter(r => estaActiva(r) && areaDe(r) === a.id).sort((x, y) => primeroUrgente(ordenUrgente)(x, y) || diasEnArea(y) - diasEnArea(x))
    return <Columna key={a.id} titulo={a.label} icono={a.icon} color={a.color} cantidad={ordenes.length} demoradas={ordenes.filter(r => estaDemorada(r)).length}
      gente={ops.filter(o => o.area === a.id).map(o => o.nombre).join(", ") || "Sin responsable"}>
      {ordenes.length ? ordenes.map(r => <Tarjeta key={r.id} r={r} op={ops.find(o => o.id === r.operario_id)} compra={abiertas.find(c => c.reparacion_id === r.id)} cambiarArea={cambiarArea} cambiarEstado={cambiarEstado} perfil={perfil} />) : <Vacia />}
    </Columna>
  })
  // Compras va después de las áreas de reparación y antes de Envío y Retiro
  columnas.splice(4, 0, <Columna key="compras" titulo="Compras" icono="🛒" color={C.text} solida cantidad={abiertas.length} demoradas={abiertas.filter(tarde).length}
    gente={`${abiertas.filter(c => c.estado === "Pendiente").length} por comprar · ${abiertas.filter(c => c.estado === "Pedido").length} en camino`} onClick={() => setTab("compras")}>
    {abiertas.length ? abiertas.map(c => <div key={c.id} style={{ background: tarde(c) ? "rgba(255,77,109,.14)" : C.surface2, border: `1px solid ${tarde(c) ? C.danger : C.border}`, borderRadius: 8, padding: 10, fontSize: 12 }}>
      <div style={{ fontWeight: 700, fontSize: 13 }}>{c.descripcion}</div>
      <div style={{ color: C.muted, marginTop: 3 }}>{reps.find(r => r.id === c.reparacion_id)?.nro_orden || (c.turno_id ? "Turno confirmado" : "Reposición")} · {c.estado} · {dias(diasDesde(c.created_at))}</div>
    </div>) : <Vacia />}
  </Columna>)
  return <div style={{ display: "flex", gap: 10, overflowX: "auto", alignItems: "flex-start", paddingBottom: 10, marginBottom: 20 }}>{columnas}</div>
}
