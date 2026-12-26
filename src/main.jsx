import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { ConsultaEstado } from './pages/ConsultaEstado.jsx'
// microfix.../?estado abre la consulta pública del cliente, sin pedir usuario
const esConsulta = new URLSearchParams(window.location.search).has('estado')
if (esConsulta) document.title = 'Microfix - Estado de tu reparación'
ReactDOM.createRoot(document.getElementById('root')).render(esConsulta ? <ConsultaEstado/> : <App/>)
