import { useEffect, useState } from "react"
import { fotosDe, subirFoto } from "../../services/fotosService.js"
import { C } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
import { SacarFoto } from "./SacarFoto.jsx"
const NOMBRE = { ingreso: "Ingreso", diagnostico: "Diagnóstico", final: "Final" }
export function Fotos({ rep, momento, toast }) {
  const [fotos, setFotos] = useState([])
  const [subiendo, setSubiendo] = useState(false)
  const cargar = () => fotosDe(rep.id).then(({ data, error }) => error ? toast(textoError(error), "err") : setFotos(data))
  useEffect(() => { cargar() }, [rep.id])
  async function subir(blob) {
    setSubiendo(true)
    const { error } = await subirFoto({ blob, negocio: rep.user_id, reparacion_id: rep.id, momento })
    setSubiendo(false)
    if (error) return toast(textoError(error), "err")
    toast("Foto guardada"); cargar()
  }
  return <div>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
      {fotos.map(f => <a key={f.id} href={f.url} target="_blank" rel="noreferrer" style={{ textAlign: "center", fontSize: 11, color: C.muted, textDecoration: "none" }}><img src={f.url} alt={`Foto de ${NOMBRE[f.momento]}`} style={{ display: "block", width: 96, height: 96, objectFit: "cover", borderRadius: 8, border: `1px solid ${C.border}` }} />{NOMBRE[f.momento]}</a>)}
      {!fotos.length && <span style={{ color: C.muted, fontSize: 12 }}>Sin fotos todavía</span>}
    </div>
    {momento && (subiendo ? <span style={{ color: C.accent }}>Guardando foto...</span> : <SacarFoto onFoto={subir} texto={`Foto de ${NOMBRE[momento].toLowerCase()}`} toast={toast} />)}
  </div>
}
