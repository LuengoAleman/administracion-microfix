import { comprasOrdenadas, cuandoHaceFalta, listaCompras } from "../../logic/compras.js"
import { puede } from "../../logic/acceso.js"
import { useTurnos } from "../../hooks/useTurnos.js"
import { C, cardStyle, ghostButtonStyle } from "../../styles/theme.js"
import { diaDe, today } from "../../utils/formatters.js"
import { Recorrido } from "../turnos/Recorrido.jsx"
import { DeGuardia } from "../turnos/DeGuardia.jsx"
import { Arrepentimientos } from "../turnos/Arrepentimientos.jsx"
import { Registros } from "../turnos/Registros.jsx"
import { TarjetaTurno } from "../turnos/TarjetaTurno.jsx"

const Titulo = ({ children, n, color = C.danger }) => <h2 style={{ fontSize: 15, margin: "0 0 10px" }}>{children} {n > 0 && <b style={{ background: color, color: color === C.danger ? "#fff" : C.bg, borderRadius: 20, padding: "2px 9px", fontSize: 13 }}>{n}</b>}</h2>
const chico = { fontSize: 13, color: "var(--c-sub,#a3a9bf)" }

// Lo primero del día: señas y turnos por confirmar, y qué salir a comprar
export function PorConfirmar(props) {
  const { registros, turnos, compras, reps, pagos, setTab, perfil, toast } = props
  const acciones = useTurnos(props)
  const hoy = today(), manana = today(new Date(Date.now() + 86400000))
  const guardias = turnos.filter(t => t.guardia && ["A confirmar", "Confirmado"].includes(t.estado))
  const revisar = turnos.filter(t => t.estado === "A confirmar" && !t.guardia)
  const esperan = turnos.filter(t => t.estado === "Reservado" && !t.guardia && Date.now() - new Date(t.created_at) < 86400000).length
  const proximos = turnos.filter(t => t.estado === "Confirmado" && !t.guardia && diaDe(t.inicio) >= hoy && diaDe(t.inicio) <= manana)
  const filas = comprasOrdenadas(compras, { reps, turnos, pagos })
  const comprar = filas.filter(f => f.c.estado === "Pendiente" && f.grupo === "comprar")
  const reponer = filas.filter(f => f.c.estado === "Pendiente" && f.grupo === "reponer")
  const esperar = filas.filter(f => f.c.estado === "Pendiente" && f.grupo === "esperar")
  const camino = filas.filter(f => f.c.estado === "Pedido").length, noHay = filas.filter(f => f.c.estado === "No se consigue").length
  return <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,400px),1fr))", gap: 16, marginBottom: 20 }}>
    {puede(perfil, "turnos") && <div style={{ gridColumn: "1 / -1" }}><DeGuardia {...props} /></div>}
    {puede(perfil, "turnos") && guardias.length > 0 && <section style={{ ...cardStyle, borderColor: "var(--c-accent2,#ff6b35)", gridColumn: "1 / -1" }}><Titulo n={guardias.length}>🚨 Guardia de equipos mojados</Titulo>{guardias.map(t => <TarjetaTurno key={t.id} t={t} {...props} acciones={acciones} breve />)}</section>}
    {puede(perfil, "turnos") && <section style={{ ...cardStyle, borderColor: revisar.length + registros.length ? C.warn : C.border }}>
      <Titulo n={revisar.length + registros.length}>📅 Señas y turnos por confirmar</Titulo>
      <Arrepentimientos {...props} />
      <Registros {...props} />
      {!revisar.length && !registros.length && <p style={{ ...chico, marginTop: 0 }}>👍 No hay señas para revisar.</p>}
      {revisar.map(t => <TarjetaTurno key={t.id} t={t} {...props} acciones={acciones} breve />)}
      <Recorrido {...props} />
      {proximos.length > 0 && <><h3 style={{ fontSize: 13, margin: "14px 0 8px" }}>Confirmados para hoy y mañana ({proximos.length})</h3>{proximos.map(t => <TarjetaTurno key={t.id} t={t} {...props} acciones={acciones} breve />)}</>}
      <button style={{ ...ghostButtonStyle, marginTop: 6 }} onClick={() => setTab("agenda")}>Ver los turnos del local{esperan > 0 && ` · ${esperan} sin mandar la seña`}</button>
    </section>}
    {puede(perfil, "compras") && <section style={{ ...cardStyle, borderColor: comprar.length ? C.accent : C.border }}>
      <Titulo n={comprar.length} color={C.accent}>🛒 Comprar a primera hora</Titulo>
      {!comprar.length && <p style={{ ...chico, marginTop: 0 }}>👍 No hay compras confirmadas pendientes.</p>}
      {comprar.map(f => { const h = cuandoHaceFalta(f.para); return <div key={f.c.id} style={{ padding: "9px 0", borderTop: `1px solid ${C.border}` }}>
        <b>{f.c.descripcion}</b> {h && <b style={{ color: h.urgente ? "#ff8fa3" : "var(--c-sub,#a3a9bf)", fontSize: 12 }}>{h.texto}</b>}
        <div style={chico}><span style={{ color: "#35d07f", fontWeight: 700 }}>✓ {f.texto}</span> · {f.quien}</div></div> })}
      {reponer.length > 0 && <details style={{ marginTop: 12 }}><summary style={{ cursor: "pointer", fontWeight: 700, fontSize: 13 }}>📦 Para reponer stock ({reponer.length})</summary>{reponer.map(f => <div key={f.c.id} style={{ ...chico, padding: "6px 0" }}>{f.c.descripcion}</div>)}</details>}
      {esperar.length > 0 && <details style={{ marginTop: 12 }}><summary style={{ cursor: "pointer", fontWeight: 700, fontSize: 13, color: C.warn }}>✋ No comprar todavía: falta que confirme el cliente ({esperar.length})</summary>{esperar.map(f => <div key={f.c.id} style={{ ...chico, padding: "6px 0" }}>{f.c.descripcion} · {f.quien}</div>)}</details>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
        <button style={ghostButtonStyle} onClick={() => setTab("compras")}>Ir a Compras</button>
        {comprar.length > 0 && <button style={ghostButtonStyle} onClick={() => navigator.clipboard?.writeText(listaCompras(comprar)).then(() => toast("Lista copiada: pegala en el chat del proveedor"))}>📋 Copiar lista</button>}
        {(camino > 0 || noHay > 0) && <span style={chico}>{[camino > 0 && `🚚 ${camino} en camino`, noHay > 0 && `🚫 ${noHay} sin conseguir`].filter(Boolean).join(" · ")}</span>}
      </div>
    </section>}
  </div>
}
