import { enlace } from "../config/taller.js"
import { Empty } from "../components/common/Empty.jsx"
import { Recorrido } from "../components/turnos/Recorrido.jsx"
import { Arrepentimientos } from "../components/turnos/Arrepentimientos.jsx"
import { Registros } from "../components/turnos/Registros.jsx"
import { TarjetaTurno } from "../components/turnos/TarjetaTurno.jsx"
import { useTurnos } from "../hooks/useTurnos.js"
import { C, ghostButtonStyle, primaryButtonStyle } from "../styles/theme.js"
import { diaDe, today } from "../utils/formatters.js"

export function Agenda(props) {
  const { turnos, registros, toast } = props
  const acciones = useTurnos(props)
  const link = enlace("turno")
  const hoy = today()
  const abiertos = turnos.filter(t => t.estado === "Confirmado" && !t.guardia)
  const llegan = turnos.filter(t => !t.guardia && t.estado === "Confirmado" && t.llegada).length
  const grupos = [["🔔 Señas para revisar", turnos.filter(t => t.estado === "A confirmar" && !t.guardia)], [llegan ? "👋 Hoy: hay gente llegando" : "📍 Hoy esperamos a", abiertos.filter(t => diaDe(t.inicio) <= hoy).sort((a, b) => (b.llegada === "llegue") - (a.llegada === "llegue") || !!b.llegada - !!a.llegada || b.express - a.express || new Date(a.inicio) - new Date(b.inicio))], ["🗓️ Próximos", abiertos.filter(t => diaDe(t.inicio) > hoy)], ["⏳ Esperando la seña", turnos.filter(t => t.estado === "Reservado" && !t.guardia && Date.now() - new Date(t.created_at) < 86400000)]]
  return <div style={{ maxWidth: 1000, margin: "0 auto" }}>
    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 16 }}>
      <div style={{ flex: 1, fontSize: 20, fontWeight: 800 }}>📅 Turnos en el local</div>
      <button style={{ ...ghostButtonStyle, color: C.text }} onClick={() => navigator.clipboard?.writeText(link).then(() => toast("Link copiado: pasáselo al cliente"))}>🔗 Copiar link para clientes</button>
      <a href={link} target="_blank" rel="noreferrer" style={{ ...primaryButtonStyle, textDecoration: "none" }}>+ Cargar turno</a>
    </div>
    <Arrepentimientos {...props} />
    <Registros {...props} />
    <Recorrido {...props} />
    {!registros.length && grupos.every(([, l]) => !l.length) && <Empty icon="📅" text="No hay turnos" />}
    {grupos.map(([titulo, lista]) => lista.length > 0 && <section key={titulo} style={{ marginBottom: 20 }}><h2 style={{ fontSize: 14, margin: "0 0 8px" }}>{titulo} ({lista.length})</h2>{lista.map(t => <TarjetaTurno key={t.id} t={t} {...props} acciones={acciones} />)}</section>)}
  </div>
}
