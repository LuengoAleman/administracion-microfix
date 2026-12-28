import { useEffect, useState } from "react"
import { Empty } from "../components/common/Empty.jsx"
import { Viaje } from "../components/viajes/Viaje.jsx"
import { puede } from "../logic/acceso.js"
import { ordenarViajes, porHacer, vieneAlLocal } from "../logic/viajes.js"
import { leerMensajeros } from "../services/viajesService.js"

// Retiros, entregas y repuestos para ir a buscar. Cada mensajero ve lo suyo y lo que nadie tomó
export function Envios({ viajes, reps, perfil, reload, toast, soloMios }) {
  const recepcion = puede(perfil, "recepcion") || puede(perfil, "turnos"), yo = perfil.user_id
  const [mensajeros, setMensajeros] = useState([])
  useEffect(() => { if (recepcion && !soloMios) leerMensajeros().then(({ data }) => setMensajeros(data || [])) }, [recepcion, soloMios])
  // Al entrar se busca lo último: un turno recién confirmado ya tiene su viaje
  useEffect(() => { if (!soloMios) reload() }, [])
  const l = ordenarViajes(soloMios ? viajes.filter(v => v.mensajero === yo) : viajes, yo)
  const espera = v => !porHacer(v) && (["Por aceptar", "Objetado"].includes(v.estado) || vieneAlLocal(v))
  const grupos = [["⚠️ El cliente no está de acuerdo", l.filter(v => v.estado === "Objetado")], ["🛵 Para hacer", l.filter(porHacer)], ["⏳ En camino al local o esperando al cliente", l.filter(v => espera(v) && v.estado !== "Objetado")], ["✅ Terminados", soloMios ? [] : l.filter(v => ["Aceptado", "Cerrado"].includes(v.estado) && !espera(v)).sort((a, b) => new Date(b.confirmado_el || b.created_at) - new Date(a.confirmado_el || a.created_at)).slice(0, 20)]].filter(g => g[1].length)
  if (soloMios && !grupos.length) return null
  return <div style={soloMios ? { marginBottom: 20 } : { maxWidth: 1000, margin: "0 auto" }}>
    {!soloMios && <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 16 }}>🛵 Envíos, retiros y compras para buscar</div>}
    {!grupos.length && <Empty icon="🛵" text="No hay viajes por ahora" />}
    {grupos.map(([t, lista]) => <section key={t} style={{ marginBottom: 20 }}><h2 style={{ fontSize: 15, margin: "0 0 8px" }}>{t} ({lista.length})</h2>{lista.map(v => <Viaje key={v.id} {...{ v, reps, mensajeros, reload, toast }} recepcion={puede(perfil, "recepcion")} />)}</section>)}
  </div>
}
