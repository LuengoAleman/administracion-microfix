import { Impresoras } from "../components/orden/Impresoras.jsx"
import { useEffect, useState } from "react"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { celularInternacional, ROLES, textoAuth } from "../logic/acceso.js"
import { agregarCelular, cambiarCorreo, cerrarTodas, confirmarCelular, empezarSegundoPaso, listarFactores, pedirCorreo, quitarSegundoPaso, RECUPERAR_POR_CELULAR, verificarSegundoPaso } from "../services/authService.js"
import { C, cardStyle, dangerButtonStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"

const texto = { fontSize: 13, color: "var(--c-sub,#a3a9bf)", margin: "6px 0 14px", lineHeight: 1.5 }
const Caja = ({ titulo, children }) => <section style={cardStyle}><div style={{ fontWeight: 800, fontSize: 15 }}>{titulo}</div>{children}</section>

export function MiCuenta({ session, perfil, toast }) {
  const user = session.user
  const [factor, setFactor] = useState(undefined)
  const [alta, setAlta] = useState(null)
  const [codigo, setCodigo] = useState("")
  const [correo, setCorreo] = useState("")
  const [cel, setCel] = useState("")
  const [codCel, setCodCel] = useState(null)
  const cargar = () => listarFactores().then(({ data }) => setFactor(data?.totp?.[0] || null))
  useEffect(() => { cargar() }, [])
  async function hacer(accion, aviso) {
    const { data, error } = await accion()
    if (error) { toast(textoAuth(error), "err"); return null }
    if (aviso) toast(aviso)
    return data || true
  }
  const activar = async () => { const d = await hacer(empezarSegundoPaso); if (d) setAlta(d) }
  const confirmar = async () => { if (await hacer(() => verificarSegundoPaso(alta.id, codigo.trim()), "Verificación en dos pasos activada")) { setAlta(null); setCodigo(""); cargar() } }
  const quitar = async () => { if (confirm("¿Quitar la verificación en dos pasos? Tu cuenta queda menos protegida.") && await hacer(() => quitarSegundoPaso(factor.id), "Verificación quitada")) cargar() }
  const enviarCel = async () => {
    const tel = celularInternacional(cel)
    if (!tel) return toast("Escribí el celular con código de área, sin 0 ni 15", "err")
    if (await hacer(() => agregarCelular(tel), "Te enviamos un código")) setCodCel("")
  }
  return <div>
    <div style={{ marginBottom: 18 }}><div style={{ fontSize: 20, fontWeight: 800 }}>🔐 Mi cuenta</div><div style={{ fontSize: 12, color: C.muted }}>{user.email} · {ROLES[perfil.rol]}</div></div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 16 }}>
      <Caja titulo="Impresoras de este puesto"><Impresoras /></Caja>
      <Caja titulo="Verificación en dos pasos">
        <p style={texto}>Además de la contraseña, pide un código que cambia cada 30 segundos en tu celular. Aunque te roben la contraseña, no pueden entrar.</p>
        {factor && <><div style={{ color: C.accent, fontWeight: 700, marginBottom: 12 }}>✅ Activada</div><button style={dangerButtonStyle} onClick={quitar}>Quitar</button></>}
        {factor === null && !alta && <button style={primaryButtonStyle} onClick={activar}>Activar</button>}
        {alta && <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontSize: 13 }}>1. Escaneá este código con Google Authenticator.</div>
          <img src={alta.totp.qr_code} alt="Código QR para la app de verificación" style={{ width: 180, background: "#fff", padding: 8, borderRadius: 8 }} />
          <div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)", wordBreak: "break-all" }}>¿No podés escanear? Cargá esta clave: <b data-secreto>{alta.totp.secret}</b></div>
          <div style={{ fontSize: 13 }}>2. Escribí el código que te muestra.</div>
          <input aria-label="Código de la app" inputMode="numeric" maxLength={6} value={codigo} onChange={e => setCodigo(e.target.value)} style={inputStyle} />
          <button style={primaryButtonStyle} onClick={confirmar}>Confirmar</button>
        </div>}
      </Caja>
      <Caja titulo="Contraseña">
        <p style={texto}>Te enviamos un enlace a {user.email} para cambiarla. Al hacerlo se cierran las demás sesiones.</p>
        <button style={primaryButtonStyle} onClick={() => hacer(() => pedirCorreo(user.email), "Te enviamos el enlace")}>Cambiar contraseña</button>
      </Caja>
      <Caja titulo="Correo de recuperación">
        <p style={texto}>Es el mismo con el que entrás. Si lo cambiás, hay que confirmarlo desde los dos correos.</p>
        <FieldGroup label="Correo nuevo"><input aria-label="Correo nuevo" type="email" value={correo} onChange={e => setCorreo(e.target.value)} style={inputStyle} /></FieldGroup>
        <button style={{ ...ghostButtonStyle, marginTop: 10 }} disabled={!correo} onClick={() => hacer(() => cambiarCorreo(correo.trim()), "Confirmá el cambio desde tu correo")}>Cambiar correo</button>
      </Caja>
      {RECUPERAR_POR_CELULAR && <Caja titulo="Celular de recuperación">
        <p style={texto}>{user.phone ? `Verificado: +${user.phone}` : "Verificá tu número para poder recuperar la cuenta con un código."}</p>
        {codCel === null
          ? <><FieldGroup label="Celular"><input aria-label="Celular" type="tel" value={cel} onChange={e => setCel(e.target.value)} style={inputStyle} placeholder="11 2345 6789" /></FieldGroup><button style={{ ...ghostButtonStyle, marginTop: 10 }} onClick={enviarCel}>Enviar código</button></>
          : <><FieldGroup label="Código recibido"><input aria-label="Código recibido" inputMode="numeric" value={codCel} onChange={e => setCodCel(e.target.value)} style={inputStyle} /></FieldGroup><button style={{ ...primaryButtonStyle, marginTop: 10 }} onClick={async () => { if (await hacer(() => confirmarCelular(celularInternacional(cel), codCel.trim()), "Celular verificado")) setCodCel(null) }}>Verificar</button></>}
      </Caja>}
      <Caja titulo="Sesiones abiertas">
        <p style={texto}>¿Perdiste el celular o dejaste la cuenta abierta en otra computadora? Cerrá todo y volvé a entrar.</p>
        <button style={dangerButtonStyle} onClick={() => hacer(cerrarTodas)}>Cerrar sesión en todos lados</button>
      </Caja>
    </div>
  </div>
}
