import { useEffect, useState } from "react"
import { puede } from "../../logic/acceso.js"
import { tomarGuardia } from "../../services/guardiaService.js"
import { leerAgenda } from "../../services/turnosService.js"
import { C, cardStyle, inputStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"

const PLAZO = 24 * 3600000, SIN_INFORME = ["Ingresado", "Diagnosticando", "En reparación"]
// Quién atiende la guardia ahora, y qué informes hay que mandar antes de las 24 h
export function DeGuardia({ perfil, toast, turnos, reps }) {
  const [a, setA] = useState(null)
  useEffect(() => { leerAgenda().then(({ data }) => setA(data)) }, [])
  const deben = turnos.filter(t => t.guardia && t.reparacion_id).map(t => reps.find(r => r.id === t.reparacion_id)).filter(r => r && SIN_INFORME.includes(r.estado) && !r.info_cliente)
  if (!a?.guardias?.length && !deben.length) return null
  const actual = a?.guardia_activa ? a.guardia_telefono : ""
  async function cambiar(e) {
    const tel = e.target.value || null
    const { error } = await tomarGuardia(tel)
    if (error) return toast(textoError(error), "err")
    setA(x => ({ ...x, guardia_activa: !!tel, guardia_telefono: tel || x.guardia_telefono })); toast(tel ? "Cambió la guardia" : "Guardia apagada: nadie puede pedirla")
  }
  return <section style={{ ...cardStyle, padding: 14, marginBottom: 16, borderColor: actual ? "#ff6b35" : C.border }}>
    {a?.guardias?.length > 0 && <label style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}><b>🚨 Técnico de turno</b>
      <select aria-label="Quién está de guardia" value={actual || ""} onChange={cambiar} disabled={!puede(perfil, "recepcion")} style={{ ...inputStyle, width: "auto", minWidth: 220 }}><option value="">Nadie (guardia apagada)</option>{a.guardias.map(g => <option key={g.telefono} value={g.telefono}>{g.nombre} · {g.telefono}</option>)}</select></label>}
    {deben.map(r => { const h = Math.floor((new Date(r.created_at).getTime() + PLAZO - Date.now()) / 3600000); return <div key={r.id} style={{ marginTop: 10, fontSize: 14 }}>📝 <b>{r.nro_orden}</b> · {r.cliente_nombre} · {r.modelo}: falta el informe. <b style={{ color: h < 6 ? "#ff8fa3" : C.warn }}>{h < 0 ? "Se pasó el plazo de 24 h" : h < 1 ? "Queda menos de 1 hora" : `Quedan ${h} h`}</b></div> })}
  </section>
}
