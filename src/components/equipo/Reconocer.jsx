import { useEffect, useRef, useState } from "react"
import { mismoModelo, modelosEnPistas } from "../../logic/modelos.js"
import { fotoReferencia, identificar } from "../../services/fotosService.js"
import { C, ghostButtonStyle } from "../../styles/theme.js"
import { cargarModelos } from "./BuscadorModelo.jsx"
import { aBase64 } from "../../utils/imagen.js"

// Google Lens no se puede conectar a otra app: se le manda la foto desde el celular, o se copia en la computadora
function Lens({ foto, texto = "Buscá equipos parecidos con esta foto:" }) {
  const [paso, setPaso] = useState("")
  async function buscar() {
    const archivo = new File([foto], "equipo.jpg", { type: "image/jpeg" })
    if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [archivo] })) {
      setPaso("Elegí Google Lens o Google en la lista. Después volvé acá y escribí el modelo.")
      return navigator.share({ files: [archivo] }).catch(() => {})
    }
    window.open("https://www.google.com/imghp?hl=es", "_blank")
    try {
      const img = await createImageBitmap(foto), c = document.createElement("canvas"); c.width = img.width; c.height = img.height; c.getContext("2d").drawImage(img, 0, 0)
      await navigator.clipboard.write([new ClipboardItem({ "image/png": new Promise(ok => c.toBlob(ok, "image/png")) })])
      setPaso("Copiamos la foto. En Google tocá el ícono de la cámara y pegala con Ctrl + V. Después volvé acá y escribí el modelo.")
    } catch {
      const a = document.createElement("a"); a.href = URL.createObjectURL(foto); a.download = "equipo.jpg"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      setPaso("Descargamos la foto. En Google tocá el ícono de la cámara y subila. Después volvé acá y escribí el modelo.")
    }
  }
  return <div style={{ marginTop: 10, color: "var(--c-sub,#a3a9bf)", fontSize: 13 }}>{texto} <button type="button" onClick={buscar} style={{ ...ghostButtonStyle, color: C.text, marginLeft: 6 }}>🔎 Buscar con Google Lens</button>{paso && <div role="status" style={{ marginTop: 8, color: C.accent }}>{paso}</div>}</div>
}

const SEGURO = 80 // desde este porcentaje se completa solo; por debajo, elige la persona
// Dice qué modelo es a partir de la foto trasera. Google Lens queda como último recurso
export function Reconocer({ foto, reps, modelo, onElegir, gerente }) {
  const [estado, setEstado] = useState({ paso: "buscando" })
  const yaElegido = useRef(modelo); yaElegido.current = modelo
  useEffect(() => {
    let vivo = true
    setEstado({ paso: "buscando" })
    aBase64(foto).then(identificar).then(async ({ data, error }) => {
      if (!vivo) return
      if (error) return setEstado({ paso: "error", sinClave: error.message === "sin_clave", texto: error.message === "sin_clave" ? "" : error.message })
      // Si respondió Google, sus resultados se cruzan con nuestra lista de modelos
      if (!data.candidatos.length && data.pistas?.length + (data.texto_visible || "").length > 0) data.candidatos = modelosEnPistas(await cargarModelos(), { pistas: data.pistas, texto: data.texto_visible })
      data.candidatos = [...data.candidatos].sort((a, b) => b.coincidencia - a.coincidencia).slice(0, 3)
      const [uno, dos] = data.candidatos
      if (uno?.coincidencia >= SEGURO && !(dos?.coincidencia >= SEGURO) && !yaElegido.current) onElegir({ marca: uno.marca, modelo: uno.modelo })
      const refs = await Promise.all(data.candidatos.map(c => fotoReferencia(reps.filter(r => mismoModelo(r.modelo, c.modelo)).map(r => r.id))))
      if (vivo) setEstado({ paso: "listo", ...data, candidatos: data.candidatos.map((c, i) => ({ ...c, ref: refs[i] })) })
    }).catch(() => vivo && setEstado({ paso: "error", texto: "No se pudo analizar la foto. Buscá el modelo abajo." }))
    return () => { vivo = false }
  }, [foto])
  if (estado.paso === "buscando") return <div role="status" style={{ color: C.accent, padding: "10px 0" }}>🔎 Buscando el modelo...</div>
  if (estado.paso === "error") return <div role="status" style={{ padding: "8px 0" }}>{estado.texto && <div style={{ color: C.warn, fontSize: 13, marginBottom: 8 }}>{estado.texto}</div>}{estado.sinClave && gerente && <div style={{ fontSize: 13, color: C.warn }}>El reconocimiento automático está apagado: falta cargar la clave de Google en Supabase. Esto lo ve solo el gerente.</div>}<Lens foto={foto} /></div>
  if (!estado.candidatos.length) return <div role="status" style={{ color: C.warn, fontSize: 13, padding: "8px 0" }}>No se distingue el equipo. Probá con más luz, sin funda, o buscá el modelo abajo.<Lens foto={foto} /></div>
  return <div style={{ margin: "10px 0" }}>
    <div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)", marginBottom: 8 }}>{modelo && estado.candidatos.some(c => mismoModelo(modelo, c.modelo)) ? `Parece un ${modelo}. Si no es, elegí otro.` : "¿Cuál es? El porcentaje es una estimación."}{estado.texto_visible && ` Texto leído: ${estado.texto_visible.slice(0, 80)}`}</div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 10 }}>
      {estado.candidatos.map(c => {
        const elegido = modelo && mismoModelo(modelo, c.modelo)
        const color = c.coincidencia >= 75 ? "#35d07f" : c.coincidencia >= 40 ? C.warn : "var(--c-sub,#a3a9bf)"
        return <div key={c.marca + c.modelo} style={{ border: `2px solid ${elegido ? C.accent : C.border}`, borderRadius: 10, padding: 10, background: C.surface2 }}>
          {c.ref ? <img src={c.ref} alt={`Referencia de ${c.modelo}`} style={{ width: "100%", height: 120, objectFit: "contain", background: "#000", borderRadius: 6 }} /> : <a href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${c.marca} ${c.modelo} back`)}`} target="_blank" rel="noreferrer" style={{ display: "flex", height: 120, alignItems: "center", justifyContent: "center", border: `1px dashed ${C.border}`, borderRadius: 6, color: C.accent, fontSize: 12 }}>Ver imágenes ↗</a>}
          <div style={{ display: "flex", justifyContent: "space-between", gap: 6, marginTop: 8 }}><b>{c.marca} {c.modelo}</b><b style={{ color }}>{c.coincidencia}%</b></div>
          <div style={{ fontSize: 11, color: "var(--c-sub,#a3a9bf)", margin: "4px 0 8px" }}>{c.motivo}</div>
          <button type="button" style={{ ...ghostButtonStyle, width: "100%", color: C.accent, borderColor: C.accent }} onClick={() => onElegir({ marca: c.marca, modelo: c.modelo })}>{elegido ? "✓ Elegido" : "Es este"}</button>
        </div>
      })}
    </div>
    <Lens foto={foto} texto="¿No es ninguno?" />
  </div>
}
