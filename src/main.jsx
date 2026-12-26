import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { ConsultaEstado } from './pages/ConsultaEstado.jsx'
// microfix.../?estado abre la consulta pública del cliente, sin pedir usuario
// y /?o=CODIGO abre directo la orden del cliente
const parametros = new URLSearchParams(window.location.search)
const codigo = parametros.get('o')
const esConsulta = parametros.has('estado') || !!codigo
if (esConsulta) document.title = 'Microfix - Estado de tu reparación'
ReactDOM.createRoot(document.getElementById('root')).render(esConsulta ? <ConsultaEstado codigo={codigo}/> : <App/>)
