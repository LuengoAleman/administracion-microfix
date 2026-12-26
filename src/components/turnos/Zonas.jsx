import { useEffect, useState } from "react"
import { activarZonas, leerZonas } from "../../services/guardiaService.js"
import { C, ghostButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"

// Dónde se retira y cuánto se tarda desde el local. Se guarda al tocar
export function Zonas({ toast, salida }) {
  const [zonas, setZonas] = useState([])
  useEffect(() => { leerZonas().then(({ data }) => setZonas(data || [])) }, [])
  async function cambiar(partido, activa, localidad) {
    const { data, error } = await activarZonas(partido, activa, localidad)
    if (error || !data?.length) return toast(error ? textoError(error) : "Solo el gerente puede cambiar las zonas", "err")
    setZonas(z => z.map(x => data.find(d => d.partido === x.partido && d.localidad === x.localidad) || x))
  }
  const partidos = [...new Set(zonas.map(z => z.partido))]
  return <div style={{ margin: "14px 0" }}><b style={{ fontSize: 14 }}>Dónde retiran</b><div style={{ fontSize: 12, color: C.muted }}>Solo hasta 25 km por calle desde Ezpeleta. Los minutos son de viaje sin tránsito. Al cliente se le suman {salida} para salir y un margen según la hora.</div>
    {partidos.map(p => { const l = zonas.filter(z => z.partido === p), n = l.filter(z => z.activa).length; return <details key={p} style={{ borderTop: `1px solid ${C.border}`, padding: "8px 0" }}><summary style={{ cursor: "pointer" }}><b>{p}</b> <span style={{ fontSize: 13, color: C.muted }}>{n} de {l.length} · {Math.min(...l.map(z => z.minutos))} a {Math.max(...l.map(z => z.minutos))} min</span></summary>
      <button style={{ ...ghostButtonStyle, margin: "8px 0" }} onClick={() => cambiar(p, n < l.length)}>{n < l.length ? "Activar todas" : "Apagar todas"}</button>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: 6 }}>{l.map(z => <label key={z.localidad} style={{ fontSize: 14 }}><input type="checkbox" checked={z.activa} onChange={e => cambiar(p, e.target.checked, z.localidad)} /> {z.localidad} <span style={{ color: C.muted }}>{z.minutos} min</span></label>)}</div></details> })}
  </div>
}
