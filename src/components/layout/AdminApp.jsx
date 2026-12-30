import { useEffect, useRef, useState } from "react"
import { Logo } from "../common/Logo.jsx"
import { BarraAbajo, BarraArriba, PanelMenu } from "./Menu.jsx"
import { useCelular } from "../../hooks/useCelular.js"
import { tituloDe } from "../../logic/menu.js"
import { Pepe } from "../ayuda/Pepe.jsx"
import { Asistencia } from "../../pages/Asistencia.jsx"
import { Envios } from "../../pages/Envios.jsx"
import { modera } from "../../logic/pepe.js"
import { porHacer, vieneAlLocal } from "../../logic/viajes.js"
import { Campana, PedirPermiso } from "../avisos/Campana.jsx"
import { BarraTrabajo } from "../tecnico/BarraTrabajo.jsx"
import { useTrabajo } from "../../hooks/useTrabajo.js"
import { useAvisos } from "../../hooks/useAvisos.js"
import { soltarPush } from "../../services/avisosService.js"
import { GuardiaPanel } from "../../pages/GuardiaPanel.jsx"
import { compraAbierta } from "../../logic/compras.js"
import { MiEmpresa } from "../../pages/MiEmpresa.jsx"
import { aplicarTema } from "../../utils/tema.js"
import { leerNegocio } from "../../services/negocioService.js"
import { TABS } from "../../config/catalogs.js"
import { useAdminData } from "../../hooks/useAdminData.js"
import { useOrdenes } from "../../hooks/useOrdenes.js"
import { useGuardarOrden } from "../../hooks/useGuardarOrden.js"
import { Caja } from "../../pages/Caja.jsx"
import { sinCerrar } from "../../logic/cierre.js"
import { Agenda } from "../../pages/Agenda.jsx"
import { Configuracion } from "../../pages/Configuracion.jsx"
import { Ingreso } from "../../pages/Ingreso.jsx"
import { MisTareas } from "../../pages/MisTareas.jsx"
import { useNavegacion } from "../../hooks/useNavegacion.js"
import { useGuia } from "../../hooks/useGuia.js"
import { ladosDe, nivelDe, tareasDe } from "../../logic/guia.js"
import { usarTaller } from "../../config/taller.js"
import { usa } from "../../logic/versiones.js"
import { PorAvisar } from "../orden/PorAvisar.jsx"
import { Versiones } from "../../pages/Versiones.jsx"
import { MiGuia } from "../../pages/MiGuia.jsx"
import { Analisis } from "../guia/Analisis.jsx"
import { Ayuda } from "../guia/Ayuda.jsx"
import { Catalogos } from "../common/Catalogos.jsx"
import { useCatalogosTaller } from "../../hooks/useCatalogosTaller.js"
import { alTeclear } from "../../logic/teclado.js"
import { useVersionNueva } from "../../hooks/useVersionNueva.js"
import { useToast } from "../../hooks/useToast.js"
import { signOut } from "../../services/authService.js"
import { primaryButtonStyle, C, dangerButtonStyle, ghostButtonStyle } from "../../styles/theme.js"
import { ToastContainer } from "../common/ToastContainer.jsx"
import { Dashboard } from "../../pages/Dashboard.jsx"
import { Reparaciones } from "../../pages/Reparaciones.jsx"
import { Compras } from "../../pages/Compras.jsx"
import { Clientes } from "../../pages/Clientes.jsx"
import { Operarios } from "../../pages/Operarios.jsx"
import { StockPage } from "../../pages/StockPage.jsx"
import { inicioDe, puede, puedeVer } from "../../logic/acceso.js"
import { usePerfil } from "../acceso/Acceso.jsx"
import { Equipo } from "../../pages/Equipo.jsx"
import { MiCuenta } from "../../pages/MiCuenta.jsx"
import { Finanzas } from "../../pages/Finanzas.jsx"

export function AdminApp({ session }) {
    const { toasts, add: toast, cerrar } = useToast()
  const persona = usePerfil()
  const [turnoIngreso, setTurnoIngreso] = useState(null)
  const { tab: abierta, abrir, volver, avisarAlSalir, pendiente } = useNavegacion(inicioDe(persona), () => setTurnoIngreso(null))
  const hayNueva = useVersionNueva(pendiente)
  const { guia, cambiarNivel, cambiarAyuda, recargarGuia } = useGuia(abierta, toast)
  // La versión elegida por el gerente define qué pantallas existen para todo el equipo
  const perfil = { ...persona, user_id: session.user.id, modulos: guia?.modulos || undefined }
  const tab = puedeVer(abierta, perfil) ? abierta : inicioDe(perfil) || "guia"
  usarTaller(guia && !guia.principal ? guia.slug : "")
  const [despues, setDespues] = useState(false)
  const [negocio, setNegocio] = useState(null)
  useEffect(() => { leerNegocio().then(({ data, error }) => { if (data) setNegocio(data); else if (!error) aplicarTema(null, "panel") }) }, [])
  useEffect(() => { if (negocio) aplicarTema(negocio.tema, "panel") }, [negocio?.tema])
  const celular = useCelular(), [menu, setMenu] = useState(false)
  const lados = ladosDe(perfil)
  const analizar = guia && !despues && lados.length > 0 && lados.every(l => !guia[l])
  // En nivel inicial la barra muestra solo las pantallas de sus tareas; el resto está en el botón Menú
  const simple = !!guia && lados.length > 0 && lados.every(l => nivelDe(guia, l) === 1) && perfil.rol !== "gerente"
  const basicas = ["guia", "ayuda", "cuenta", ...(perfil.rol === "mensajero" ? ["envios"] : []), tab, ...tareasDe(perfil).map(t => t.tab)]
  const pestanas = TABS.filter(t => puedeVer(t.id, perfil)), visibles = simple ? pestanas.filter(t => basicas.includes(t.id)) : pestanas
  // Quien hace un viaje sin tener el permiso (técnico de guardia) lo ve en Mis tareas
  const [foco, setFoco] = useState({ n: 0 })
  // Pepe puede abrir una parte de la pantalla (por ejemplo, Proveedores dentro de Compras)
  const setTab = (t, parte) => { if (typeof parte === "string") setFoco(f => ({ n: f.n + 1, tab: t, parte })); const x = t === "envios" && !puedeVer(t, perfil) ? "tareas" : t; if (puedeVer(x, perfil)) abrir(x) }
  const [pedidoAyuda, setPedidoAyuda] = useState({})
  const abrirAyuda = t => { setPedidoAyuda(t); abrir("ayuda") }
  const ingresarTurno = t => { if (abrir("ingreso")) setTurnoIngreso(t) }
  // Los datos son del negocio, no de cada persona
  const uid = perfil.dueno_id
  const admin = puede(perfil, "administrar")
  const data = useAdminData(uid)
  const { loading, errorCarga, ...sharedData } = data
  const acciones = useOrdenes({ ...sharedData, toast, asigna: puede(perfil, "recepcion"), perfil })
  const guardarOrden = useGuardarOrden({ ...sharedData, uid, recepcion: puede(perfil, "recepcion"), repuestos: usa(perfil, "repuestos") })
  const trabajo = useTrabajo({ reload: data.reload, toast })
  const shared = { ...sharedData, ...acciones, guardarOrden, setTab, ingresarTurno, avisarAlSalir, toast, uid, perfil, admin, guia, cambiarNivel, cambiarAyuda, recargarGuia, setNegocio, trabajo }
  const catalogos = useCatalogosTaller({ ...sharedData, toast })
  const repuestosAbiertos = sinCerrar(data.entregas).length
  const porConfirmar = data.turnos.filter(t => t.estado === "A confirmar" && !t.guardia).length + data.registros.length
  const viajes = data.viajes.filter(v => porHacer(v) || v.estado === "Objetado" || vieneAlLocal(v)).length
  const porRevisar = modera(perfil) ? data.consultas.filter(c => c.estado === "Pendiente").length : 0
  const guardias = data.turnos.filter(t => t.guardia && ["A confirmar", "Confirmado"].includes(t.estado)).length
  const avisos = useAvisos({ toast, ir: setTab, reload: data.reload })
  // Quien toca un aviso con la app cerrada entra directo a esa pantalla
  const pedida = useRef(new URLSearchParams(window.location.search).get("ir"))
  useEffect(() => { if (guia === undefined || loading || !pedida.current) return; const t = pedida.current; pedida.current = null; window.history.replaceState(window.history.state, "", "/?panel"); setTab(t) }, [guia, loading])
  // Datos para instalar el panel como app. No van en las páginas de los clientes
  useEffect(() => { const l = [["manifest", "/panel.webmanifest"], ["apple-touch-icon", "/icono-192.png"]].map(([rel, href]) => { const x = document.createElement("link"); x.rel = rel; x.href = href; if (rel === "manifest") x.crossOrigin = "use-credentials"; document.head.append(x); return x }); return () => l.forEach(x => x.remove()) }, [])
  const comprasAbiertas = !usa(perfil, "repuestos") ? 0 : data.compras.filter(compraAbierta).length

  // Números de pendientes al lado de cada pantalla
  const avisosMenu = {}
  const contar = (id, cantidad, color, texto, que, n = cantidad) => { if (cantidad > 0) (avisosMenu[id] ||= []).push({ cantidad, color, texto, que, n }) }
  contar("ayuda", porRevisar, C.warn, C.bg, "Para revisar")
  contar("envios", viajes, C.warn, C.bg, "Viajes pendientes")
  contar("guardia", guardias, "var(--c-accent2,#ff6b35)", "#1d0a02", "Guardias abiertas")
  contar("agenda", porConfirmar, C.danger, "#fff", "Por confirmar")
  contar(puede(perfil, "compras") ? "compras" : "tareas", repuestosAbiertos, C.warn, C.bg, "Repuestos sin aclarar", `🔁${repuestosAbiertos}`)
  contar("compras", comprasAbiertas, C.text, C.bg, "Compras abiertas")
  const salir = async () => { await soltarPush(); signOut() }
  const barra = { tabs: visibles, tab, inicio: inicioDe(perfil), avisos: avisosMenu, abierto: menu, abrir: () => setMenu(!menu), ir: t => { setMenu(false); setTab(t) } }

  if (loading || guia === undefined) return <div style={{ minHeight: "100vh", background: C.bg, display: "flex", alignItems: "center", justifyContent: "center", color: C.muted, fontSize: 14 }}>Cargando datos...</div>

  return <div style={{ background: C.bg, minHeight: "100vh", color: C.text, fontFamily: "system-ui,'Segoe UI',sans-serif", fontSize: 14 }}>
    <header style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: "0 16px", display: "flex", alignItems: "center", gap: 10, position: "sticky", top: 0, zIndex: 100, height: 52 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
        <Logo empresa={negocio} alto={34} />{guia?.taller && !guia.principal && <b style={{ fontSize: 13 }}>{guia.taller}</b>}
      </div>
      {celular ? <b style={{ flex: 1, minWidth: 0, fontSize: 16, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{tituloDe(tab)}</b> : <BarraArriba {...barra} />}
      <Campana a={avisos} ir={setTab} toast={toast} />
      {!celular && <button onClick={salir} style={{ ...dangerButtonStyle, fontSize: 12, padding: "7px 12px", flexShrink: 0 }}>Salir</button>}
    </header>
    <Catalogos.Provider value={catalogos}><main onKeyDown={alTeclear} style={{ padding: celular ? "14px 12px 150px" : "20px 20px 100px", maxWidth: tab === "dashboard" ? 1800 : 1300, margin: "0 auto" }}>
      {volver && <button onClick={volver} style={{ ...ghostButtonStyle, color: C.text, marginBottom: 14, padding: "9px 16px" }}>← Volver</button>}
      {hayNueva && <div role="status" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", border: `2px solid ${C.warn}`, borderRadius: 10, padding: "12px 16px", marginBottom: 16 }}><span style={{ flex: 1, minWidth: 220 }}><b>🔄 Hay una versión nueva del sistema.</b> Terminá lo que estás cargando y actualizá.</span><button style={primaryButtonStyle} onClick={() => (!pendiente() || confirm("Hay algo sin guardar. ¿Actualizar igual?")) && window.location.reload()}>Actualizar ahora</button></div>}
      {errorCarga && <div role="alert" style={{ background: "rgba(255,77,109,.12)", border: `1px solid ${C.danger}`, borderRadius: 10, padding: "12px 16px", marginBottom: 16 }}>⚠️ {errorCarga}</div>}
      {analizar && <Analisis perfil={perfil} onListo={async n => { await cambiarNivel(n); setTab("guia") }} onDespues={() => setDespues(true)} />}
      {!analizar && <>
      <BarraTrabajo {...{ perfil, reps: data.reps, trabajos: data.trabajos, avances: data.avances, trabajo, silencio: avisos.silencio }} ir={setTab} />
      <PedirPermiso a={avisos} toast={toast} />
      <Ayuda key={tab} tab={tab} perfil={perfil} guia={guia} cambiarAyuda={cambiarAyuda} />
      {puede(perfil, "recepcion") && ["guia", "ingreso", "reps", "dashboard"].includes(tab) && <PorAvisar {...shared} />}
      {tab === "versiones" && <Versiones {...shared} />}
      {tab === "guia" && <MiGuia {...shared} />}
      {tab === "dashboard" && <Dashboard {...shared} />}
      {tab === "ingreso" && <Ingreso key={turnoIngreso?.id || "nuevo"} {...shared} turno={turnoIngreso} />}
      {tab === "caja" && <Caja {...shared} session={session} />}
      {tab === "agenda" && <Agenda {...shared} />}
      {tab === "empresa" && perfil.rol === "gerente" && <MiEmpresa {...shared} />}
      {tab === "envios" && <Envios {...shared} />}
      {tab === "ayuda" && <Asistencia key={JSON.stringify(pedidoAyuda)} {...shared} pedido={pedidoAyuda} />}
      {tab === "guardia" && <GuardiaPanel {...shared} />}
      {tab === "config" && perfil.rol === "gerente" && <Configuracion {...shared} />}
      {tab === "tareas" && <MisTareas {...shared} foco={foco.tab === tab ? foco : null} />}
      {tab === "reps" && <Reparaciones {...shared} />}
      {tab === "compras" && <Compras key={foco.n} {...shared} foco={foco.tab === tab && foco.parte} />}
      {tab === "clients" && <Clientes key={foco.n} {...shared} foco={foco.tab === tab && foco.parte} />}
      {tab === "ops" && <Operarios {...shared} />}
      {tab === "stock" && <StockPage key={foco.n} {...shared} foco={foco.tab === tab && foco.parte} />}
      {tab === "equipo" && perfil.rol === "gerente" && <Equipo key={foco.n} {...shared} foco={foco.tab === tab && foco.parte} />}
      {tab === "cuenta" && <MiCuenta {...shared} session={session} />}
      {tab === "finanzas" && puedeVer("finanzas", perfil) && <Finanzas {...shared} />}
      </>}
    </main></Catalogos.Provider>
    {!analizar && <Pepe {...{ consultas: data.consultas, perfil, reload: data.reload }} ir={setTab} abrirAyuda={abrirAyuda} />}
    {celular && <BarraAbajo {...barra} />}
    {menu && <PanelMenu {...barra} tabs={pestanas} celular={celular} cerrar={() => setMenu(false)} salir={salir} />}
    <ToastContainer toasts={toasts} cerrar={cerrar} />
  </div>
}
