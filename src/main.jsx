import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { PedirTurno } from './pages/PedirTurno.jsx'
import { ConsultaEstado } from './pages/ConsultaEstado.jsx'
// microfix.../?estado abre la consulta pública del cliente, sin pedir usuario
// y /?o=CODIGO abre directo la orden del cliente
const parametros = new URLSearchParams(window.location.search)
const codigo = parametros.get('o')
const esConsulta = parametros.has('estado') || !!codigo
// /?turno para reservar y /?t=CODIGO para ver el turno
const turno = parametros.get('t')
const esTurno = parametros.has('turno') || !!turno
if (esTurno) document.title = 'Microfix - Turnos'
if (esConsulta) document.title = 'Microfix - Estado de tu reparación'
ReactDOM.createRoot(document.getElementById('root')).render(esTurno ? <PedirTurno codigo={turno}/> : esConsulta ? <ConsultaEstado codigo={codigo}/> : <App/>)
