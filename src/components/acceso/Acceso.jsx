import { createContext, useContext, useEffect, useState } from "react"
import { problemaClave, textoAuth } from "../../logic/acceso.js"
import { faltaSegundoPaso, guardarClave, listarFactores, miPerfil, misPermisos, signOut, verificarSegundoPaso } from "../../services/authService.js"
import { inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
import { FieldGroup } from "../common/FieldGroup.jsx"
import { Aviso, enlaceStyle, formStyle, Marco } from "./Marco.jsx"

const Perfil = createContext(null)
export const usePerfil = () => useContext(Perfil)
const boton = { ...primaryButtonStyle, width: "100%", padding: 12 }
const Salir = () => <button type="button" style={enlaceStyle} onClick={signOut}>Salir</button>

function SegundoPaso({ onListo }) {
  const [codigo, setCodigo] = useState("")
  const [err, setErr] = useState("")
  const [ocupado, setOcupado] = useState(false)
  async function verificar(e) {
    e.preventDefault(); setOcupado(true); setErr("")
    const { data, error: e1 } = await listarFactores()
    const error = e1 || (await verificarSegundoPaso(data.totp[0]?.id, codigo.trim())).error
    setOcupado(false)
    if (error) setErr(textoAuth(error)); else onListo()
  }
  return <Marco titulo="Verificación en dos pasos" texto="Abrí tu app de códigos (Google Authenticator u otra) y escribí el código de Microfix.">
    <form onSubmit={verificar} style={formStyle}>
      <input aria-label="Código de verificación" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={codigo} onChange={e => setCodigo(e.target.value)} style={{ ...inputStyle, fontSize: 22, textAlign: "center", letterSpacing: 6 }} required autoFocus />
      <Aviso>{err}</Aviso><button style={boton} disabled={ocupado}>Verificar</button><Salir />
    </form>
  </Marco>
}

function NuevaClave({ onListo }) {
  const [clave, setClave] = useState("")
  const [otra, setOtra] = useState("")
  const [err, setErr] = useState("")
  const [ocupado, setOcupado] = useState(false)
  async function guardar(e) {
    e.preventDefault()
    const problema = problemaClave(clave, otra)
    if (problema) return setErr(problema)
    setOcupado(true); setErr("")
    const { error } = await guardarClave(clave)
    setOcupado(false)
    if (error) setErr(textoAuth(error)); else onListo()
  }
  return <Marco titulo="Creá tu contraseña" texto="Al menos 10 caracteres, con letras y números. No uses la misma de otro sitio.">
    <form onSubmit={guardar} style={formStyle}>
      <FieldGroup label="Contraseña nueva"><input aria-label="Contraseña nueva" type="password" autoComplete="new-password" value={clave} onChange={e => setClave(e.target.value)} style={inputStyle} required autoFocus /></FieldGroup>
      <FieldGroup label="Repetila"><input aria-label="Repetir contraseña" type="password" autoComplete="new-password" value={otra} onChange={e => setOtra(e.target.value)} style={inputStyle} required /></FieldGroup>
      <Aviso>{err}</Aviso><button style={boton} disabled={ocupado}>{ocupado ? "Guardando..." : "Guardar y entrar"}</button><Salir />
    </form>
  </Marco>
}

// Controles antes de abrir la app: segundo paso, contraseña nueva y pertenencia al equipo.
export function Acceso({ userId, recuperando, onRecuperado, children }) {
  const [estado, setEstado] = useState({ paso: "cargando" })
  const [vuelta, setVuelta] = useState(0)
  const revisar = () => setVuelta(v => v + 1)
  useEffect(() => {
    let vivo = true
    async function revisarAcceso() {
      const { falta, error: e1 } = await faltaSegundoPaso()
      if (!vivo) return
      if (e1) return setEstado({ paso: "error", texto: textoAuth(e1) })
      if (falta) return setEstado({ paso: "codigo" })
      if (recuperando) return setEstado({ paso: "clave" })
      const [{ data, error: e2 }, { data: permisos, error: e3 }] = await Promise.all([miPerfil(), misPermisos()])
      const error = e2 || e3
      if (!vivo) return
      if (error) setEstado({ paso: "error", texto: /mi_perfil|mis_permisos|schema cache/i.test(error.message) ? "Falta actualizar la base en Supabase (carpeta supabase)." : textoError(error) })
      else setEstado(data ? { paso: "adentro", perfil: { ...data, permisos } } : { paso: "ajeno" })
    }
    revisarAcceso()
    return () => { vivo = false }
  }, [userId, recuperando, vuelta])

  if (estado.paso === "cargando") return <Marco titulo="Microfix" texto="Cargando..." />
  if (estado.paso === "codigo") return <SegundoPaso onListo={revisar} />
  if (estado.paso === "clave") return <NuevaClave onListo={onRecuperado} />
  if (estado.paso === "ajeno") return <Marco titulo="Cuenta sin permiso" texto="Tu cuenta no está habilitada en el equipo. Pedile al gerente que te sume."><div style={formStyle}><Salir /></div></Marco>
  if (estado.paso === "error") return <Marco titulo="No pudimos entrar" texto={estado.texto}><div style={formStyle}><button style={boton} onClick={revisar}>Reintentar</button><Salir /></div></Marco>
  return <Perfil.Provider value={estado.perfil}>{children}</Perfil.Provider>
}
