import { useEffect, useState } from "react"
import { mismoModelo } from "../../logic/modelos.js"
import { fotoReferencia, identificar } from "../../services/fotosService.js"
import { C, ghostButtonStyle } from "../../styles/theme.js"
import { aBase64 } from "../../utils/imagen.js"

// Propone modelos a partir de la foto trasera. Siempre confirma la persona.
export function Reconocer({ foto, reps, modelo, onElegir }) {
  const [estado, setEstado] = useState({ paso: "buscando" })
  useEffect(() => {
    let vivo = true
    setEstado({ paso: "buscando" })
    aBase64(foto).then(identificar).then(async ({ data, error }) => {
      if (!vivo) return
      if (error) return setEstado({ paso: "error", texto: error.message === "sin_clave" ? "El reconocimiento por foto todavía no está activado. La foto se guarda igual: buscá el modelo abajo." : error.message })
      const refs = await Promise.all(data.candidatos.map(c => fotoReferencia(reps.filter(r => mismoModelo(r.modelo, c.modelo)).map(r => r.id))))
      if (vivo) setEstado({ paso: "listo", ...data, candidatos: data.candidatos.map((c, i) => ({ ...c, ref: refs[i] })) })
    }).catch(() => vivo && setEstado({ paso: "error", texto: "No se pudo analizar la foto. Buscá el modelo abajo." }))
    return () => { vivo = false }
  }, [foto])
  if (estado.paso === "buscando") return <div role="status" style={{ color: C.accent, padding: "10px 0" }}>🔎 Buscando el modelo...</div>
  if (estado.paso === "error") return <div role="status" style={{ color: C.warn, fontSize: 13, padding: "8px 0" }}>{estado.texto}</div>
  if (!estado.candidatos.length) return <div role="status" style={{ color: C.warn, fontSize: 13, padding: "8px 0" }}>No se distingue el equipo. Probá con más luz, sin funda, o buscá el modelo abajo.</div>
  return <div style={{ margin: "10px 0" }}>
    <div style={{ fontSize: 12, color: "#a3a9bf", marginBottom: 8 }}>¿Cuál es? El porcentaje es una estimación.{estado.texto_visible && ` Texto leído: ${estado.texto_visible.slice(0, 80)}`}</div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 10 }}>
      {estado.candidatos.map(c => {
        const elegido = modelo && mismoModelo(modelo, c.modelo)
        const color = c.coincidencia >= 75 ? "#35d07f" : c.coincidencia >= 40 ? C.warn : "#a3a9bf"
        return <div key={c.marca + c.modelo} style={{ border: `2px solid ${elegido ? C.accent : C.border}`, borderRadius: 10, padding: 10, background: C.surface2 }}>
          {c.ref ? <img src={c.ref} alt={`Referencia de ${c.modelo}`} style={{ width: "100%", height: 120, objectFit: "contain", background: "#000", borderRadius: 6 }} /> : <a href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${c.marca} ${c.modelo} back`)}`} target="_blank" rel="noreferrer" style={{ display: "flex", height: 120, alignItems: "center", justifyContent: "center", border: `1px dashed ${C.border}`, borderRadius: 6, color: C.accent, fontSize: 12 }}>Ver imágenes ↗</a>}
          <div style={{ display: "flex", justifyContent: "space-between", gap: 6, marginTop: 8 }}><b>{c.marca} {c.modelo}</b><b style={{ color }}>{c.coincidencia}%</b></div>
          <div style={{ fontSize: 11, color: "#a3a9bf", margin: "4px 0 8px" }}>{c.motivo}</div>
          <button type="button" style={{ ...ghostButtonStyle, width: "100%", color: C.accent, borderColor: C.accent }} onClick={() => onElegir({ marca: c.marca, modelo: c.modelo })}>{elegido ? "✓ Elegido" : "Es este"}</button>
        </div>
      })}
    </div>
  </div>
}
