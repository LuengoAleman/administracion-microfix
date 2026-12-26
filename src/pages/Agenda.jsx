import { useState } from "react"
import { Empty } from "../components/common/Empty.jsx"
import { areaPorTipo, elegirOperario } from "../logic/areas.js"
import { consultarRepuesto } from "../logic/repuestos.js"
import { saveCompra } from "../services/comprasService.js"
import { updateTurno, verComprobante } from "../services/turnosService.js"
import { C, cardStyle, dangerButtonStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { textoError } from "../utils/errores.js"
import { diaDe, fmtMoney, fmtTurno, today, waLink } from "../utils/formatters.js"

const STOCK = { hay: ["🟢 Hay repuesto", "#35d07f"], ultima: ["🟡 Última unidad", C.warn], comprar: ["🔴 Hay que comprar", "#ff8fa3"] }

export function Agenda({ turnos, setTurnos, ops, reps, stock, compras, setCompras, ingresarTurno, toast, uid }) {
  const [elegido, setElegido] = useState({})
  const [ocupado, setOcupado] = useState(null)
  const link = `${window.location.origin}/?turno`
  const operarioDe = t => elegido[t.id] ?? t.operario_id ?? elegirOperario(ops, reps, areaPorTipo(t.tipo)) ?? ""
  async function cambiar(t, cambios, aviso) {
    setOcupado(t.id)
    const { data, error } = await updateTurno(t.id, cambios)
    setOcupado(null)
    if (error) { toast(textoError(error), "err"); return }
    setTurnos(ts => ts.map(x => x.id === t.id ? data : x)); toast(aviso); return data
  }
  const avisar = (t, texto) => t.cliente_tel && window.open(waLink(t.cliente_tel, `Hola ${t.cliente_nombre}! ${texto}\n${window.location.origin}/?t=${t.codigo}`), "_blank")
  async function confirmar(t) { if (await cambiar(t, { estado: "Confirmado", operario_id: operarioDe(t) || null }, "Turno confirmado: ya lo ve el técnico")) avisar(t, `Tu turno está confirmado ✅\n*${fmtTurno(t.inicio)}*\n${t.servicio} · ${t.marca || ""} ${t.modelo}`) }
  async function rechazar(t) { const motivo = prompt("¿Por qué? El cliente lo va a ver.", "No pudimos verificar la seña. Escribinos."); if (motivo && await cambiar(t, { estado: "Rechazado", motivo }, "Turno rechazado")) avisar(t, motivo) }
  async function comprobante(t) { const { data, error } = await verComprobante(t.comprobante); if (error) return toast("No se pudo abrir el comprobante", "err"); window.open(data.signedUrl, "_blank") }
  async function pedir(t, rep) {
    const { data, error } = await saveCompra({ user_id: uid, descripcion: `${rep.descripcion} (turno ${fmtTurno(t.inicio)})`, categoria: rep.categoria, modelo: rep.modelo, stock_id: rep.item?.id || null })
    if (error) return toast(textoError(error), "err")
    setCompras(cs => [...cs, data]); toast("Enviado a Compras")
  }
  const hoy = today()
  const abiertos = turnos.filter(t => t.estado === "Confirmado")
  const grupos = [["🔔 Señas para revisar", turnos.filter(t => t.estado === "A confirmar")], ["📍 Hoy", abiertos.filter(t => diaDe(t.inicio) <= hoy)], ["🗓️ Próximos", abiertos.filter(t => diaDe(t.inicio) > hoy)], ["⏳ Esperando la seña", turnos.filter(t => t.estado === "Reservado" && Date.now() - new Date(t.created_at) < 86400000)]]
  return <div style={{ maxWidth: 1000, margin: "0 auto" }}>
    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 16 }}>
      <div style={{ flex: 1, fontSize: 20, fontWeight: 800 }}>📅 Turnos</div>
      <button style={{ ...ghostButtonStyle, color: C.text }} onClick={() => navigator.clipboard?.writeText(link).then(() => toast("Link copiado: pasáselo al cliente"))}>🔗 Copiar link para clientes</button>
      <a href={link} target="_blank" rel="noreferrer" style={{ ...primaryButtonStyle, textDecoration: "none" }}>+ Cargar turno</a>
    </div>
    {grupos.every(([, l]) => !l.length) && <Empty icon="📅" text="No hay turnos" />}
    {grupos.map(([titulo, lista]) => lista.length > 0 && <section key={titulo} style={{ marginBottom: 20 }}><h2 style={{ fontSize: 14, margin: "0 0 8px" }}>{titulo} ({lista.length})</h2>
      {lista.map(t => {
        const rep = consultarRepuesto({ tipo: t.tipo, marca: t.marca, modelo: t.modelo }, stock, reps), st = STOCK[rep.estado]
        const pedido = rep.estado === "comprar" && compras.some(c => c.estado !== "Recibido" && c.descripcion.startsWith(rep.descripcion))
        const revisar = t.estado === "A confirmar"
        return <div key={t.id} style={{ ...cardStyle, padding: 14, marginBottom: 8, borderColor: revisar ? C.warn : C.border, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 240 }}><div style={{ fontWeight: 800, color: C.accent }}>{fmtTurno(t.inicio)} <span style={{ color: C.muted, fontWeight: 500 }}>· {t.minutos} min</span></div>
            <div style={{ fontWeight: 700 }}>{t.cliente_nombre} · {t.marca} {t.modelo}</div><div style={{ fontSize: 13, color: "#a3a9bf" }}>{t.servicio}{t.detalle && ` · ${t.detalle}`}{t.sena > 0 && ` · seña ${fmtMoney(t.sena)}`}</div>
            {st && <div style={{ fontSize: 13, fontWeight: 700, color: st[1], marginTop: 3 }}>{st[0]} {rep.estado === "comprar" && (pedido ? "· ya pedido" : <button style={{ ...ghostButtonStyle, padding: "3px 10px", fontSize: 12 }} onClick={() => pedir(t, rep)}>Pedir a Compras</button>)}</div>}</div>
          {t.comprobante && <button style={{ ...ghostButtonStyle, color: C.text }} onClick={() => comprobante(t)}>🧾 Ver comprobante</button>}
          {t.estado !== "Reservado" && <select aria-label="Técnico del turno" value={operarioDe(t)} onChange={e => { const v = e.target.value; setElegido(x => ({ ...x, [t.id]: v })); if (!revisar) cambiar(t, { operario_id: v || null }, "Técnico cambiado") }} style={{ ...inputStyle, width: 160 }}><option value="">Sin asignar</option>{ops.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select>}
          {revisar && <><button style={primaryButtonStyle} disabled={ocupado === t.id} onClick={() => confirmar(t)}>Confirmar</button><button style={dangerButtonStyle} disabled={ocupado === t.id} onClick={() => rechazar(t)}>Rechazar</button></>}
          {t.estado === "Confirmado" && <><button style={primaryButtonStyle} onClick={() => ingresarTurno(t)}>Llegó</button><button style={ghostButtonStyle} onClick={() => avisar(t, `Te recordamos tu turno: *${fmtTurno(t.inicio)}*`)}>📲 Recordar</button>{diaDe(t.inicio) <= hoy && <button style={ghostButtonStyle} onClick={() => cambiar(t, { estado: "No vino" }, "Marcado como ausente")}>No vino</button>}</>}
        </div>
      })}</section>)}
  </div>
}
