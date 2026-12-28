import { useState } from "react"
import { PUESTOS, SECCIONES, seccionSugerida } from "../../logic/pepe.js"
import { revisarConsulta } from "../../services/ayudaService.js"
import { C, cardStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
import { FieldGroup } from "../common/FieldGroup.jsx"
const NOMBRE = { pregunta: "🙋 Pregunta", solucion: "💡 Solución", termino: "📖 Palabra para el glosario" }
// El gerente, o quien administra, corrige, confirma la sección y recién ahí lo ve todo el equipo
export function Revisar({ c, reload, toast }) {
  const [f, setF] = useState({ titulo: c.titulo, respuesta: c.respuesta || "", seccion: c.seccion || seccionSugerida(`${c.titulo} ${c.detalle}`), puesto: c.puesto || "" }), [ocupado, setOcupado] = useState(false)
  const poner = k => e => setF(x => ({ ...x, [k]: e.target.value })), falta = !f.respuesta.trim() || !f.seccion
  async function mandar(publicar) {
    let motivo = ""; if (!publicar) { motivo = prompt("¿Por qué no se publica? Lo lee quien lo mandó."); if (motivo === null) return }
    setOcupado(true); const { error } = await revisarConsulta({ id: c.id, ...f, publicar, motivo }); setOcupado(false)
    if (error) return toast(textoError(error), "err"); toast(publicar ? "Publicado: Pepe ya lo sabe" : "No se publicó"); reload()
  }
  return <article aria-label={`Revisar: ${c.titulo}`} data-campos style={{ ...cardStyle, padding: 16, marginBottom: 10, borderColor: C.warn }}>
    <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", marginBottom: 8 }}>{NOMBRE[c.tipo]} de <b style={{ color: C.text }}>{c.autor_nombre}</b></div>{c.detalle && <p style={{ margin: "0 0 10px", whiteSpace: "pre-wrap" }}>{c.detalle}</p>}
    <FieldGroup label="Título"><input aria-label="Título" value={f.titulo} maxLength={160} onChange={poner("titulo")} style={inputStyle} /></FieldGroup>
    <div style={{ margin: "10px 0" }}><FieldGroup label="Respuesta"><textarea aria-label="Respuesta" value={f.respuesta} maxLength={2000} onChange={poner("respuesta")} placeholder="Escribí la respuesta que va a dar Pepe" style={{ ...inputStyle, minHeight: 90, fontSize: 14 }} /></FieldGroup></div>
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}>
      <FieldGroup label="¿A qué sección va?"><select aria-label="Sección" value={f.seccion} onChange={poner("seccion")} style={{ ...inputStyle, width: 180 }}><option value="">Elegí</option>{Object.entries(SECCIONES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></FieldGroup>
      <FieldGroup label="¿Para quién?"><select aria-label="Puesto" value={f.puesto} onChange={poner("puesto")} style={{ ...inputStyle, width: 160 }}><option value="">Todos</option>{Object.entries(PUESTOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></FieldGroup>
      <button data-principal style={{ ...primaryButtonStyle, opacity: falta ? .5 : 1 }} disabled={ocupado || falta} onClick={() => mandar(true)}>Aceptar y publicar</button><button style={ghostButtonStyle} disabled={ocupado} onClick={() => mandar(false)}>No publicar</button></div>
  </article>
}
