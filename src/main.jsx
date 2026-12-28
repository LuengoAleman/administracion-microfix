import React, { lazy, Suspense } from 'react'
import ReactDOM from 'react-dom/client'
import { TALLER } from './config/taller.js'
import { tallerPublico } from './services/versionesService.js'
import { aplicarTema, temaDelPanel, temaGuardado } from './utils/tema.js'
// La página principal es pública. El panel del equipo está en /?panel
//   /?guardia equipos mojados · /?g=CODIGO ver el pedido de guardia
//   /?turno pedir turno · /?t=CODIGO ver el turno · /?estado consultar · /?o=CODIGO ver la orden
const Inicio = lazy(() => import('./pages/Inicio.jsx').then(m => ({ default: m.Inicio })))
const PedirTurno = lazy(() => import('./pages/PedirTurno.jsx').then(m => ({ default: m.PedirTurno })))
const ConsultaEstado = lazy(() => import('./pages/ConsultaEstado.jsx').then(m => ({ default: m.ConsultaEstado })))
const Guardia = lazy(() => import('./pages/Guardia.jsx').then(m => ({ default: m.Guardia })))
const Arrepentimiento = lazy(() => import('./pages/Arrepentimiento.jsx').then(m => ({ default: m.Arrepentimiento })))
const App = lazy(() => import('./App.jsx'))
const SinTaller = () => <main style={{ minHeight: '100vh', background: '#0b0e14', color: '#fff', fontFamily: 'system-ui', padding: 40 }}><h1 style={{ fontSize: 24 }}>No encontramos ese taller</h1><p>Revisá el enlace o pedíselo de nuevo.</p></main>
const p = new URLSearchParams(window.location.search)
const correo = new URLSearchParams(window.location.hash.slice(1))
const conSesion = () => { try { return Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k)) } catch { return false } }
const poner = (titulo, pagina) => { document.title = titulo; return pagina }
const pagina = p.has('arrepentimiento') ? poner('Microfix - Botón de arrepentimiento', <Arrepentimiento/>)
  : p.has('guardia') || p.get('g') ? poner('Microfix - Guardia 24 horas', <Guardia codigo={p.get('g')}/>)
  : p.has('turno') || p.get('t') ? poner('Microfix - Turnos', <PedirTurno codigo={p.get('t')}/>)
  : p.has('estado') || p.get('o') ? poner('Microfix - Estado de tu reparación', <ConsultaEstado codigo={p.get('o')}/>)
  // Quien ya inició sesión, o llega desde un correo de acceso, va directo al panel
  : !p.has('inicio') && (p.has('panel') || p.has('code') || correo.has('type') || correo.has('error') || conSesion()) ? poner('Microfix - Panel', <App/>)
  : <Inicio/>
// Colores del taller: primero los recordados, después los que dice la base. En el panel los pone AdminApp
const panel = pagina.type === App, donde = panel ? 'panel' : TALLER || 'web', recordado = temaGuardado(donde)
if (recordado) aplicarTema(recordado)
if (!panel || !recordado) tallerPublico().then(({ data }) => { if (data && !(panel && temaDelPanel())) aplicarTema(data.tema, panel ? '' : donde) })
const raiz = ReactDOM.createRoot(document.getElementById('root')), mostrar = x => raiz.render(<Suspense fallback={null}>{x}</Suspense>)
// Con el nombre de un taller en el enlace, primero se comprueba que la base respondió por ese taller y no por otro
if (!TALLER) mostrar(pagina)
else tallerPublico().then(({ data }) => {
  if (data?.slug !== TALLER) return mostrar(<SinTaller />)
  document.title = document.title.replace('Microfix', data.nombre)
  document.querySelectorAll('meta[name=description], meta[property^="og:"], link[rel=canonical]').forEach(m => m.remove())
  mostrar(p.has('turno') && data.modulos && !data.modulos.includes('turnos') ? <Inicio /> : pagina)
})
