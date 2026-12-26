import { useState } from "react"
import { celularInternacional, textoAuth } from "../logic/acceso.js"
import { enlaceVencido, pedirCodigoCelular, pedirCorreo, RECUPERAR_POR_CELULAR, signIn, verificarCodigoCelular } from "../services/authService.js"
import { inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { Aviso, enlaceStyle, formStyle, Marco } from "./acceso/Marco.jsx"
import { FieldGroup } from "./common/FieldGroup.jsx"

const boton = { ...primaryButtonStyle, width: "100%", padding: 12 }
export function Login({ onRecuperar }) {
  const [modo, setModo] = useState("entrar") // entrar | correo | celular | codigo
  const [email, setEmail] = useState("")
  const [pass, setPass] = useState("")
  const [cel, setCel] = useState("")
  const [codigo, setCodigo] = useState("")
  const [err, setErr] = useState(enlaceVencido ? "El enlace venció o ya se usó. Pedí uno nuevo." : "")
  const [ok, setOk] = useState("")
  const [ocupado, setOcupado] = useState(false)
  const ir = m => { setModo(m); setErr(""); setOk(""); setCodigo("") }
  const enviar = accion => async e => {
    e.preventDefault(); setOcupado(true); setErr(""); setOk("")
    await accion(); setOcupado(false)
  }
  const entrar = enviar(async () => {
    const { error } = await signIn(email.trim(), pass)
    if (error) setErr(textoAuth(error))
  })
  // Siempre responde lo mismo, para no revelar qué correos o celulares tienen cuenta
  const correo = enviar(async () => {
    const { error } = await pedirCorreo(email.trim())
    if (error && (error.status === 429 || !error.status)) return setErr(textoAuth(error))
    if (error?.status >= 500 || error?.code === "email_address_not_authorized") return setErr("El servidor no pudo enviar el correo. Avisale al gerente.")
    setOk("Si ese correo tiene cuenta, te llegó un enlace para crear una contraseña nueva. Mirá también en spam.")
  })
  const celular = enviar(async () => {
    const tel = celularInternacional(cel)
    if (!tel) return setErr("Escribí el celular con código de área, sin 0 ni 15.")
    const { error } = await pedirCodigoCelular(tel)
    if (error?.status === 429) return setErr(textoAuth(error))
    ir("codigo"); setOk("Si ese celular está verificado en una cuenta, te llegó un código.")
  })
  const verificar = enviar(async () => {
    onRecuperar(true)
    const { error } = await verificarCodigoCelular(celularInternacional(cel), codigo.trim())
    if (error) { onRecuperar(false); setErr("El código no es correcto o venció.") }
  })
  const volver = <button type="button" style={enlaceStyle} onClick={() => ir("entrar")}>Volver a ingresar</button>

  if (modo === "correo") return <Marco titulo="Recuperar cuenta" texto="Te mandamos un enlace a tu correo para crear una contraseña nueva.">
    <form onSubmit={correo} style={formStyle}>
      <FieldGroup label="Correo"><input aria-label="Correo" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} style={inputStyle} required autoFocus /></FieldGroup>
      <Aviso>{err}</Aviso><Aviso ok>{ok}</Aviso>
      <button style={boton} disabled={ocupado}>{ocupado ? "Enviando..." : "Enviar enlace"}</button>
      {RECUPERAR_POR_CELULAR && <button type="button" style={enlaceStyle} onClick={() => ir("celular")}>Prefiero un código al celular</button>}
      {volver}
    </form>
  </Marco>
  if (modo === "celular") return <Marco titulo="Recuperar por celular" texto="Tiene que ser el número que verificaste en Mi cuenta.">
    <form onSubmit={celular} style={formStyle}>
      <FieldGroup label="Celular"><input aria-label="Celular" type="tel" autoComplete="tel" value={cel} onChange={e => setCel(e.target.value)} style={inputStyle} placeholder="11 2345 6789" required autoFocus /></FieldGroup>
      <Aviso>{err}</Aviso>
      <button style={boton} disabled={ocupado}>{ocupado ? "Enviando..." : "Enviar código"}</button>
      <button type="button" style={enlaceStyle} onClick={() => ir("correo")}>Usar mi correo</button>{volver}
    </form>
  </Marco>
  if (modo === "codigo") return <Marco titulo="Ingresá el código">
    <form onSubmit={verificar} style={formStyle}>
      <Aviso ok>{ok}</Aviso>
      <input aria-label="Código" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={codigo} onChange={e => setCodigo(e.target.value)} style={{ ...inputStyle, fontSize: 22, textAlign: "center", letterSpacing: 6 }} required autoFocus />
      <Aviso>{err}</Aviso>
      <button style={boton} disabled={ocupado}>{ocupado ? "Verificando..." : "Verificar"}</button>{volver}
    </form>
  </Marco>
  return <Marco titulo="Microfix" texto="Plataforma de gestión">
    <form onSubmit={entrar} style={formStyle}>
      <FieldGroup label="Email"><input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} style={inputStyle} placeholder="tu@email.com" required autoFocus /></FieldGroup>
      <FieldGroup label="Contraseña"><input type="password" autoComplete="current-password" value={pass} onChange={e => setPass(e.target.value)} style={inputStyle} placeholder="••••••••" required /></FieldGroup>
      <Aviso>{err}</Aviso>
      <button type="submit" style={boton} disabled={ocupado}>{ocupado ? "Ingresando..." : "Ingresar"}</button>
      <button type="button" style={enlaceStyle} onClick={() => ir("correo")}>Olvidé mi contraseña</button>
      <a href="/?inicio" style={{ ...enlaceStyle, textAlign: "center" }}>← Volver a la página</a>
    </form>
  </Marco>
}
