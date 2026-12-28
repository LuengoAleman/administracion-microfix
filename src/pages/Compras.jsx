import { Fragment, useEffect, useState } from "react"
import { DatoUrgente, ROJO, Urgente } from "../components/urgente/Urgente.jsx"
import { compraUrgente } from "../logic/urgencia.js"
import { ElegirTecnico } from "../components/common/ElegirTecnico.jsx"
import { Empty } from "../components/common/Empty.jsx"
import { AccionesCompra } from "../components/compras/AccionesCompra.jsx"
import { Proveedores } from "../components/compras/Proveedores.jsx"
import { ControlRepuestos } from "../components/repuestos/ControlRepuestos.jsx"
import { DIAS_ALERTA } from "../config/areas.js"
import { falta } from "../logic/presencia.js"
import { puede } from "../logic/acceso.js"
import { diasDesde } from "../logic/areas.js"
import { comprasOrdenadas, cuandoHaceFalta, ESTADO_COMPRA, llegadaDe, motivoCompra } from "../logic/compras.js"
import { paraEntregar } from "../logic/taller.js"
import { entregarRepuesto, recibirCompra, saveCompra } from "../services/comprasService.js"
import { leerProveedores } from "../services/proveedoresService.js"
import { C, cardStyle, ghostButtonStyle, primaryButtonStyle } from "../styles/theme.js"
import { textoError } from "../utils/errores.js"
import { diaDe, fmtDate, fmtTurno } from "../utils/formatters.js"

const FILTROS = [["abiertas", "Abiertas", c => !["Recibido", "Cancelada"].includes(c.estado)], ["comprar", "Falta comprar", c => c.estado === "Pendiente"], ["camino", "En camino", c => c.estado === "Pedido"], ["no", "Sin conseguir", c => c.estado === "No se consigue"], ["historial", "Terminadas", c => ["Recibido", "Cancelada"].includes(c.estado)]]
const th = { textAlign: "left", fontSize: 12, color: "var(--c-sub,#a3a9bf)", fontWeight: 700, padding: "10px 12px", whiteSpace: "nowrap" }, td = { padding: "12px", verticalAlign: "top", borderTop: `1px solid ${C.border}`, fontSize: 14 }

export function Compras({ compras, setCompras, reps, ops, stock, reload, toast, perfil, turnos, pagos, entregas: repuestos, guia, viajes = [], foco }) {
  const gestiona = puede(perfil, "compras"), gerente = perfil.rol === "gerente"
  const entregas = paraEntregar(reps)
  const [filtro, setFiltro] = useState("abiertas")
  const [abierta, setAbierta] = useState(null)
  const [ocupada, setOcupada] = useState(null)
  const [para, setPara] = useState({})
  const [proveedores, setProveedores] = useState([])
  const [verProv, setVerProv] = useState(foco === "proveedores")
  useEffect(() => { if (gestiona) leerProveedores().then(({ data, error }) => { if (error) toast(textoError(error), "err"); else setProveedores(data) }) }, [gestiona])
  // Si quien tenía la orden no está, hay que elegir a otro
  const recibe = r => para[r.id] ?? (falta(ops.find(o => o.id === r.operario_id)) ? "" : r.operario_id)
  const datos = { reps, turnos, pagos }, prueba = FILTROS.find(f => f[0] === filtro)[2], cerradas = filtro === "historial"
  const filas = cerradas ? compras.filter(prueba).map(c => ({ c, ...motivoCompra(c, datos) })).sort((a, b) => new Date(b.c.recibido_el || b.c.created_at) - new Date(a.c.recibido_el || a.c.created_at)).slice(0, 100) : comprasOrdenadas(compras, datos).filter(f => prueba(f.c))
  async function hacer(c, accion, aviso) {
    setOcupada(c.id)
    const { data, error } = await accion()
    setOcupada(null)
    if (error) { toast(textoError(error), "err"); return }
    if (aviso) toast(aviso)
    return data || true
  }
  async function cambiar(c, cambios, aviso) {
    const data = await hacer(c, () => saveCompra(cambios, c.id), aviso)
    if (!data) return
    setCompras(cs => cs.map(x => x.id === c.id ? data : x)); if (cambios.estado) setAbierta(null)
  }
  const recibir = async (c, costo, tecnico) => { if (await hacer(c, () => recibirCompra(c.id, Number(costo) || null, tecnico || null), tecnico ? `Recibido. El repuesto y la orden son de ${ops.find(o => o.id === tecnico)?.nombre}` : "Recibido: ya está en stock")) { setAbierta(null); await reload() } }
  const consultado = (c, proveedor, medio) => cambiar(c, { consultados: [...(c.consultados || []), { proveedor, medio, cuando: new Date().toISOString() }].slice(-20) })
  return <div>
    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 16 }}><div style={{ flex: 1, fontSize: 20, fontWeight: 800 }}>🛒 Compras</div>
      {gerente && <button style={{ ...ghostButtonStyle, color: C.text }} aria-expanded={verProv} onClick={() => setVerProv(!verProv)}>🏪 Proveedores ({proveedores.length})</button>}</div>
    {verProv && gerente && <Proveedores {...{ proveedores, setProveedores, toast }} onCerrar={() => setVerProv(false)} />}
    {gestiona && <ControlRepuestos {...{ entregas: repuestos, reps, ops, stock, reload, toast }} />}
    {gestiona && entregas.length > 0 && <section style={{ ...cardStyle, borderColor: C.accent, marginBottom: 16 }}>
      <div style={{ fontWeight: 800, marginBottom: 8 }}>📦 Para entregarle al técnico ({entregas.length})</div>
      {entregas.map(r => <div key={r.id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 0", borderTop: `1px solid ${C.border}`, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 200 }}><b>{stock.find(s => s.id === r.stock_id)?.nombre || "Repuesto"}</b><div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)" }}>{r.nro_orden} · {r.marca} {r.modelo}</div></div>
        <ElegirTecnico aria-label={`Técnico para ${r.nro_orden}`} {...{ ops, reps }} valor={recibe(r)} actual={r.operario_id} onCambio={v => setPara(p => ({ ...p, [r.id]: v }))} style={{ width: 210 }} />
        <button style={primaryButtonStyle} disabled={ocupada === r.id || !(recibe(r))} onClick={async () => { if (await hacer(r, () => entregarRepuesto(r.id, recibe(r)), "Entregado y descontado del stock")) await reload() }}>Entregar</button>
      </div>)}
    </section>}
    <div role="group" aria-label="Filtrar compras" style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>{FILTROS.map(([id, t, f]) => <button key={id} aria-pressed={filtro === id} onClick={() => { setFiltro(id); setAbierta(null) }} style={{ ...ghostButtonStyle, padding: "8px 13px", ...(filtro === id ? { color: C.accent, borderColor: C.accent } : {}) }}>{t}{id !== "historial" && ` (${compras.filter(f).length})`}</button>)}</div>
    {!filas.length ? <Empty icon="🛒" text={cerradas ? "Todavía no hay compras terminadas" : "No hay nada acá"} /> : <div style={{ ...cardStyle, padding: 0, overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
      <thead><tr>{["Repuesto", "Para", "Estado", "Proveedor", "Pedido el", cerradas ? "Terminó el" : "Llega", ...(gestiona && !cerradas ? [""] : [])].map((x, i) => <th key={i} scope="col" style={th}>{x}</th>)}</tr></thead>
      <tbody>{filas.map(({ c, grupo, texto, quien, para }) => {
        const cuando = !cerradas && cuandoHaceFalta(para), d = diasDesde(c.created_at), e = ESTADO_COMPRA[c.estado], llega = llegadaDe(c), ver = abierta === c.id
        return <Fragment key={c.id}><tr style={{ background: ver ? C.surface2 : "none", boxShadow: compraUrgente(c) ? `inset 4px 0 ${ROJO}` : "none" }}>
          <td style={td}>{compraUrgente(c) && <div style={{ marginBottom: 4 }}><Urgente x={c} /><DatoUrgente x={c} /></div>}<b>{c.cantidad > 1 && `${c.cantidad} × `}{c.descripcion}</b><div style={{ fontSize: 12, color: !cerradas && d >= DIAS_ALERTA ? "#ff8fa3" : "var(--c-sub,#a3a9bf)" }}>Se cargó {d === 0 ? "hoy" : `hace ${d} día${d > 1 ? "s" : ""}`}</div></td>
          <td style={td}>{quien || "Stock"}<div style={{ fontSize: 12, fontWeight: 700, color: grupo === "comprar" ? "#35d07f" : grupo === "esperar" ? C.warn : "var(--c-sub,#a3a9bf)" }}>{grupo === "esperar" ? "✋ No comprar todavía: " : ""}{texto}</div>{cuando && <b style={{ fontSize: 12, color: cuando.urgente ? "#ff8fa3" : "var(--c-sub,#a3a9bf)" }}>{cuando.texto}</b>}</td>
          <td style={{ ...td, whiteSpace: "nowrap" }}><b style={{ color: e.color }}>{e.icono} {e.texto}</b>{c.intentos > 0 && !cerradas && <div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)" }}>{c.intentos} intento{c.intentos > 1 ? "s" : ""}</div>}{c.recordar_el && <div style={{ fontSize: 12, color: C.warn }}>⏰ {fmtTurno(c.recordar_el)}</div>}</td>
          <td style={td}>{c.proveedor || "—"}</td><td style={{ ...td, whiteSpace: "nowrap" }}>{c.pedido_el ? fmtDate(diaDe(c.pedido_el)) : "—"}</td>
          <td style={{ ...td, whiteSpace: "nowrap" }}>{cerradas ? c.recibido_el ? fmtDate(diaDe(c.recibido_el)) : "—" : <span style={{ color: llega.color, fontWeight: llega.color ? 700 : 400 }}>{llega.texto}</span>}</td>
          {gestiona && !cerradas && <td style={{ ...td, textAlign: "right" }}><button aria-expanded={ver} aria-label={`Acciones de ${c.descripcion}`} style={{ ...(ver ? ghostButtonStyle : primaryButtonStyle), whiteSpace: "nowrap", padding: "8px 14px" }} onClick={() => setAbierta(ver ? null : c.id)}>{ver ? "Cerrar" : c.estado === "Pedido" ? "Recibir" : "Comprar"}</button></td>}
        </tr>{ver && <tr style={{ background: C.surface2 }}><td colSpan={7} style={{ padding: "0 12px 12px" }}><AccionesCompra {...{ c, reload, toast, viaje: viajes.find(v => v.compra_id === c.id && ["Pendiente", "En camino"].includes(v.estado)), proveedores, gerente, cambiar, recibir, consultado }} reps={reps} ops={ops} taller={guia?.taller || "Microfix"} ocupada={ocupada === c.id} verProveedores={() => { setVerProv(true); window.scrollTo(0, 0) }} /></td></tr>}</Fragment>
      })}</tbody></table></div>}
  </div>
}
