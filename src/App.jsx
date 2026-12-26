import { useEffect, useState } from "react"
import { Login } from "./components/Login.jsx"
import { Acceso } from "./components/acceso/Acceso.jsx"
import { AdminApp } from "./components/layout/AdminApp.jsx"
import { getSession, llegaPorCorreo, onAuthStateChange } from "./services/authService.js"
import { C } from "./styles/theme.js"
import "./styles/global.css"

// Se recuerda en la pestaña para que recargar no saltee la contraseña nueva
const CLAVE = "microfix-recuperando"
const leer = () => { try { return sessionStorage.getItem(CLAVE) === "si" } catch { return false } }
const anotar = v => { try { v ? sessionStorage.setItem(CLAVE, "si") : sessionStorage.removeItem(CLAVE) } catch { /* sin almacenamiento */ } }

export default function App() {
  const [session, setSession] = useState(undefined)
  const [recuperando, setRecuperando] = useState(llegaPorCorreo || leer())
  useEffect(() => { anotar(recuperando) }, [recuperando])
  useEffect(() => {
    getSession().then(({ data: { session } }) => setSession(session))
    const { data: { subscription } } = onAuthStateChange((evento, actual) => {
      if (evento === "PASSWORD_RECOVERY") setRecuperando(true)
      if (evento === "SIGNED_OUT") setRecuperando(false)
      setSession(actual)
    })
    return () => subscription.unsubscribe()
  }, [])

  if (session === undefined) return <div style={{ minHeight: "100vh", background: C.bg, display: "flex", alignItems: "center", justifyContent: "center", color: C.muted, fontSize: 14 }}>Cargando...</div>
  if (!session) return <Login onRecuperar={setRecuperando} />
  return <Acceso userId={session.user.id} recuperando={recuperando} onRecuperado={() => setRecuperando(false)}>
    <AdminApp session={session} />
  </Acceso>
}
