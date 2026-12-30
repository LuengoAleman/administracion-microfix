import { useEffect, useRef, useState } from "react"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { Logo } from "../components/common/Logo.jsx"
import { linkSeguro, revisarEmpresa } from "../logic/empresa.js"
import { guardarNegocio, leerNegocio, NEGOCIO_BASE } from "../services/negocioService.js"
import { guardarAgenda, leerAgenda } from "../services/turnosService.js"
import { C, cardStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { pdfOrden } from "../utils/comprobante.js"
import { textoError } from "../utils/errores.js"
import { aplicarTema } from "../utils/tema.js"
import { Colores } from "../components/empresa/Colores.jsx"
import { today } from "../utils/formatters.js"
import { achicarLogo } from "../utils/imagen.js"

const CAMPOS = ["nombre", "logo", "tema", "direccion", "telefono", "horario", "email", "web", "instagram", "facebook", "tiktok", "titular_legal", "cuit", "condicion_iva", "link_sena", "link_pago", "condiciones"]
const IVA = ["Monotributista", "Responsable inscripto", "Exento"]
const EJEMPLO = { nro_orden: "EJEMPLO", fecha: today(), cliente_nombre: "Cliente de ejemplo", cliente_dni: "30111222", cliente_tel: "11 2345 6789", marca: "Samsung", modelo: "Galaxy A54 5G", tipo: "Cambio de pantalla", estado_equipo: "Pantalla rajada, Marco rayado", accesorios: "", recepcion: { entregado: "Funda, Chip", devuelto: true, prueba: { encendido: "Enciende", carga: "Carga", tacto: "Falla una parte" } }, precio_total: 100000, sena: 20000, codigo: "ejemplo" }
const grilla = { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 12 }
const Bloque = ({ titulo, texto, children }) => <section style={{ ...cardStyle, marginBottom: 16 }}><b style={{ fontSize: 16 }}>{titulo}</b><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", margin: "2px 0 12px" }}>{texto}</div>{children}</section>

// Solo el gerente. La base también lo controla.
export function MiEmpresa({ uid, toast, setNegocio, avisarAlSalir }) {
  const [f, setF] = useState(null)
  const [error, setError] = useState("")
  const [ocupado, setOcupado] = useState(false)
  const [sucio, setSucio] = useState(false)
  const archivo = useRef(null)
  useEffect(() => { Promise.all([leerNegocio(), leerAgenda()]).then(([n, a]) => n.error || a.error ? setError(textoError(n.error || a.error)) : setF({ ...NEGOCIO_BASE, ...n.data, alias_pago: a.data?.alias_pago || "", titular: a.data?.titular || "" })) }, [])
  useEffect(() => { avisarAlSalir(sucio ? "Hay datos de la empresa sin guardar. ¿Salir igual?" : ""); return () => avisarAlSalir("") }, [sucio])
  // Se ve al elegir; si sale sin guardar, vuelven los colores de antes
  const guardado = useRef(undefined)
  useEffect(() => { if (f && guardado.current === undefined) guardado.current = f.tema || null; if (f) aplicarTema(f.tema) }, [f?.tema])
  useEffect(() => () => { if (guardado.current !== undefined) aplicarTema(guardado.current) }, [])
  if (!f) return <p role={error ? "alert" : undefined}>{error || "Cargando..."}</p>
  const poner = cambios => { setF(x => ({ ...x, ...cambios })); setSucio(true) }
  const campo = (k, nombre, extra = {}) => <FieldGroup label={nombre}><input aria-label={nombre} maxLength={300} value={f[k] || ""} onChange={e => poner({ [k]: e.target.value })} style={inputStyle} {...extra} /></FieldGroup>
  async function logo(a) { try { poner({ logo: await achicarLogo(a) }) } catch { toast("No se pudo usar esa imagen. Probá con un PNG o JPG", "err") } }
  async function guardar() {
    const mal = revisarEmpresa(f)
    if (mal) return toast(mal, "err")
    setOcupado(true)
    const limpio = Object.fromEntries(CAMPOS.map(k => [k, typeof f[k] === "string" ? f[k].trim() || null : f[k] ?? null]))
    for (const k of ["link_sena", "link_pago", "web"]) limpio[k] = linkSeguro(f[k]) || null
    const n = await guardarNegocio({ user_id: uid, ...limpio }), a = n.error ? n : await guardarAgenda({ user_id: uid, alias_pago: f.alias_pago.trim(), titular: f.titular.trim() })
    setOcupado(false)
    if (a.error) return toast(textoError(a.error), "err")
    guardado.current = n.data.tema; setNegocio(n.data); setF(x => ({ ...x, ...n.data })); setSucio(false); toast("Datos de la empresa guardados")
  }
  async function ejemplo() { try { const p = await pdfOrden(EJEMPLO, f), a = document.createElement("a"); a.href = URL.createObjectURL(p); a.download = p.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) } catch { toast("No se pudo armar el PDF", "err") } }
  return <div data-campos style={{ maxWidth: 900, margin: "0 auto" }}>
    <h2 style={{ fontSize: 20, margin: "0 0 4px" }}>🏢 Mi empresa</h2><p style={{ color: "var(--c-sub,#a3a9bf)", margin: "0 0 16px" }}>Sale en la orden, el PDF, los mensajes y la página de tus clientes.</p>
    <Bloque titulo="Logo" texto="PNG o JPG. Si tiene fondo transparente, mejor: va sobre blanco.">
      <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}><Logo empresa={f} alto={90} />
        <input ref={archivo} type="file" hidden aria-label="Archivo del logo" accept="image/png,image/jpeg,image/webp" onChange={e => { const a = e.target.files[0]; e.target.value = ""; if (a) logo(a) }} />
        <button type="button" style={{ ...ghostButtonStyle, color: C.text }} onClick={() => archivo.current.click()}>{f.logo ? "Cambiar logo" : "Cargar logo"}</button>{f.logo && <button type="button" style={ghostButtonStyle} onClick={() => poner({ logo: null })}>Quitar</button>}</div></Bloque>
    <Bloque titulo="Colores" texto="Se usan en el panel, en la página de tus clientes y en el PDF."><Colores tema={f.tema} onCambio={tema => poner({ tema })} /></Bloque>
    <Bloque titulo="Contacto" texto="El WhatsApp es el número donde te escriben los clientes.">
      <div style={grilla}>{campo("nombre", "Nombre")}{campo("telefono", "WhatsApp de la empresa", { type: "tel", placeholder: "11 3109 0866" })}{campo("direccion", "Dirección")}{campo("horario", "Horario de atención", { placeholder: "Lunes a viernes de 10 a 18" })}{campo("email", "Correo", { type: "email" })}</div></Bloque>
    <Bloque titulo="Redes" texto="Alcanza con el usuario, por ejemplo @microfix_ar.">
      <div style={grilla}>{campo("instagram", "Instagram")}{campo("facebook", "Facebook")}{campo("tiktok", "TikTok")}{campo("web", "Página web", { placeholder: "https://" })}</div></Bloque>
    <Bloque titulo="Facturación" texto="Aparece al pie de la orden. La orden no reemplaza a la factura.">
      <div style={grilla}>{campo("titular_legal", "Titular o razón social")}{campo("cuit", "CUIT", { inputMode: "numeric", placeholder: "20-12345678-9" })}<FieldGroup label="Condición frente al IVA"><select aria-label="Condición frente al IVA" value={f.condicion_iva || ""} onChange={e => poner({ condicion_iva: e.target.value })} style={inputStyle}><option value="">Elegí una</option>{IVA.map(x => <option key={x}>{x}</option>)}</select></FieldGroup></div></Bloque>
    <Bloque titulo="Cobros" texto="Los links son opcionales, por ejemplo un link de Mercado Pago. Revisalos bien: ahí te van a pagar.">
      <div style={grilla}>{campo("alias_pago", "Alias")}{campo("titular", "Titular de la cuenta")}{campo("link_sena", "Link para pagar la seña del turno", { type: "url", placeholder: "https://" })}{campo("link_pago", "Link para pagar la reparación", { type: "url", placeholder: "https://" })}</div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 8, fontSize: 13 }}>{[["link_sena", "la seña"], ["link_pago", "la reparación"]].map(([k, t]) => linkSeguro(f[k]) && <a key={k} href={linkSeguro(f[k])} target="_blank" rel="noreferrer" style={{ color: C.accent }}>Probar el link de {t}</a>)}</div></Bloque>
    <Bloque titulo="Condiciones de la orden" texto="Garantía, plazos y retiro. Se imprimen al pie."><textarea aria-label="Condiciones de la orden" value={f.condiciones || ""} onChange={e => poner({ condiciones: e.target.value })} style={{ ...inputStyle, minHeight: 110, lineHeight: 1.6 }} /></Bloque>
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><button data-principal disabled={ocupado} style={{ ...primaryButtonStyle, padding: "13px 22px" }} onClick={guardar}>{ocupado ? "Guardando..." : "Guardar"}</button><button type="button" style={{ ...ghostButtonStyle, color: C.text }} onClick={ejemplo}>📄 Ver una orden de ejemplo</button></div>
  </div>
}
