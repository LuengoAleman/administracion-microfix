import { useEffect, useState } from "react"
import { CARA } from "../../logic/marcas.js"
import { fotosDe, subirFoto } from "../../services/fotosService.js"
import { C, ghostButtonStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
import { FotoConMarcas } from "./FotoConMarcas.jsx"
import { MarcarFoto } from "./MarcarFoto.jsx"
import { SacarFoto } from "./SacarFoto.jsx"
const NOMBRE = { ingreso: "Ingreso", diagnostico: "Diagnóstico", final: "Final", traslado: "Lugar de retiro", entrega: "Entrega" }
const titulo = f => [NOMBRE[f.momento], CARA[f.cara]].filter(Boolean).join(" · ")
export function Fotos({ rep, momento, toast }) {
  const [fotos, setFotos] = useState([])
  const [subiendo, setSubiendo] = useState(false)
  const [ver, setVer] = useState(null)
  const [nuevas, setNuevas] = useState({})
  const cargar = () => fotosDe(rep.id).then(({ data, error }) => error ? toast(textoError(error), "err") : setFotos(data))
  useEffect(() => { cargar() }, [rep.id])
  async function subir(datos) {
    setSubiendo(true)
    const { error } = await subirFoto({ ...datos, negocio: rep.user_id, reparacion_id: rep.id, momento })
    setSubiendo(false)
    if (error) return toast(textoError(error), "err")
    toast("Foto guardada"); if (datos.cara) setNuevas(n => ({ ...n, [datos.cara]: null })); cargar()
  }
  const faltan = momento === "ingreso" ? Object.keys(CARA).filter(c => !fotos.some(f => f.momento === "ingreso" && f.cara === c)) : []
  return <div>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
      {fotos.map(f => <button key={f.id} type="button" onClick={() => setVer(ver?.id === f.id ? null : f)} aria-pressed={ver?.id === f.id} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "center", fontSize: 11, color: "var(--c-sub,#a3a9bf)", fontFamily: "inherit" }}><img src={f.url} alt={`Foto de ${titulo(f)}`} style={{ display: "block", width: 96, height: 96, objectFit: "cover", borderRadius: 8, border: `2px solid ${ver?.id === f.id ? C.accent : C.border}` }} />{titulo(f)}{f.marcas?.length > 0 && <div style={{ color: C.warn, fontWeight: 700 }}>⚠️ {f.marcas.length} {f.marcas.length === 1 ? "marca" : "marcas"}</div>}</button>)}
      {!fotos.length && <span style={{ color: C.muted, fontSize: 12 }}>Sin fotos todavía</span>}
    </div>
    {ver && <div style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 12, marginBottom: 10 }}><MarcarFoto src={ver.url} alt={titulo(ver)} marcas={ver.marcas} /><div style={{ display: "flex", gap: 8, marginTop: 8 }}><a href={ver.url} target="_blank" rel="noreferrer" style={{ ...ghostButtonStyle, textDecoration: "none" }}>Abrir original</a><button type="button" style={ghostButtonStyle} onClick={() => setVer(null)}>Cerrar</button></div></div>}
    {subiendo ? <span style={{ color: C.accent }}>Guardando foto...</span> : momento === "ingreso" ? faltan.length > 0 && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))", gap: 14 }}>{faltan.map(c => <div key={c}><FotoConMarcas cara={c} valor={nuevas[c]} onCambio={v => setNuevas(n => ({ ...n, [c]: v }))} toast={toast} />{nuevas[c] && <button type="button" style={{ ...primaryButtonStyle, width: "100%", marginTop: 8 }} onClick={() => subir({ ...nuevas[c], cara: c })}>Guardar foto de {CARA[c].toLowerCase()}</button>}</div>)}</div>
      : momento && <SacarFoto onFoto={blob => subir({ blob })} texto={`Foto de ${NOMBRE[momento].toLowerCase()}`} toast={toast} />}
  </div>
}
