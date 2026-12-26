import { useEffect, useState } from "react"
import { guardarNegocio, leerNegocio, NEGOCIO_BASE } from "../../services/negocioService.js"
import { C, cardStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
import { FieldGroup } from "../common/FieldGroup.jsx"
export function DatosNegocio({ uid, toast }) {
  const [f, setF] = useState(NEGOCIO_BASE)
  useEffect(() => { leerNegocio().then(({ data }) => data && setF(data)) }, [])
  const c = k => ({ "aria-label": k, value: f[k] || "", onChange: e => setF(x => ({ ...x, [k]: e.target.value })), style: inputStyle })
  async function guardar() { const { error } = await guardarNegocio({ ...f, user_id: uid, ancho_termica: Number(f.ancho_termica) }); toast(error ? textoError(error) : "Datos guardados", error ? "err" : undefined) }
  return <div style={{ ...cardStyle, marginBottom: 24 }}>
    <div style={{ fontWeight: 800 }}>Datos de la orden impresa</div><div style={{ fontSize: 12, color: C.muted, marginBottom: 12 }}>Salen en el ticket, la hoja A4 y el PDF.</div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 12 }}>
      <FieldGroup label="Nombre"><input {...c("nombre")} /></FieldGroup><FieldGroup label="Dirección"><input {...c("direccion")} /></FieldGroup><FieldGroup label="Teléfono"><input {...c("telefono")} /></FieldGroup><FieldGroup label="Horario"><input {...c("horario")} /></FieldGroup>
      <FieldGroup label="Impresora térmica"><select {...c("ancho_termica")}><option value={58}>58 mm</option><option value={80}>80 mm</option></select></FieldGroup>
    </div>
    <div style={{ margin: "12px 0" }}><FieldGroup label="Condiciones (garantía, retiro, etc.)"><textarea {...c("condiciones")} style={{ ...inputStyle, minHeight: 90 }} /></FieldGroup></div>
    <button style={primaryButtonStyle} onClick={guardar}>Guardar datos</button>
  </div>
}
