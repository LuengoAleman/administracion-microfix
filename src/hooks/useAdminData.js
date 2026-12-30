import { useCallback, useEffect, useMemo, useState } from "react"
import { TIPO_REP } from "../config/catalogs.js"
import { apartarParaTurnos } from "../logic/compras.js"
import { loadAdminData } from "../services/adminService.js"
import { usarTiposPropios } from "../logic/areas.js"
import { textoError } from "../utils/errores.js"

export function useAdminData(uid) {
  const [reps, setReps] = useState([])
  const [clients, setClients] = useState([])
  const [ops, setOps] = useState([])
  const [stock, setStock] = useState([])
  const [gastos, setGastos] = useState([])
  const [compras, setCompras] = useState([])
  const [servicios, setServicios] = useState([])
  const [turnos, setTurnos] = useState([])
  const [entregas, setEntregas] = useState([])
  const [registros, setRegistros] = useState([])
  const [arrepentimientos, setArrepentimientos] = useState([])
  const [precios, setPrecios] = useState([])
  const [tiposPropios, setTipos] = useState([])
  const [trabajos, setTrabajos] = useState([])
  const [avances, setAvances] = useState([])
  const [tiempos, setTiempos] = useState([])
  const [viajes, setViajes] = useState([])
  const [consultas, setConsultas] = useState([])
  const [modelosPropios, setModelos] = useState([])
  const [pagos, setPagos] = useState({})
  const [errorCarga, setErrorCarga] = useState("")
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    const res = await loadAdminData(uid)
    // Si una tabla falla se conserva lo que ya estaba en pantalla
    const poner = (r, set) => { if (r.data) set(r.data) }
    poner(res.reparaciones, setReps); poner(res.clientes, setClients); poner(res.operarios, setOps)
    poner(res.stock, setStock); poner(res.gastos, setGastos); poner(res.compras, setCompras)
    poner(res.servicios, setServicios); poner(res.turnos, setTurnos)
    poner(res.precios, setPrecios); poner(res.tiposPropios, l => { usarTiposPropios(l); setTipos(l) }); poner(res.modelosPropios, setModelos); poner(res.trabajos, setTrabajos); poner(res.avances, setAvances); poner(res.tiempos, setTiempos); poner(res.viajes, setViajes); poner(res.consultas, setConsultas); poner(res.registros, setRegistros); poner(res.arrepentimientos, setArrepentimientos); poner(res.entregas, setEntregas); poner(res.pagos, l => setPagos(Object.fromEntries(l.map(p => [p.reparacion_id, Number(p.pagado)]))))
    const error = Object.values(res).find(r => r.error)?.error
    setErrorCarga(error ? textoError(error) : "")
  }, [uid])

  useEffect(() => {
    let active = true
    setLoading(true)
    reload().finally(() => { if (active) setLoading(false) })
    // Mantiene el tablero al día en la pantalla del taller
    const timer = setInterval(reload, 120000)
    window.addEventListener("focus", reload)
    return () => { active = false; clearInterval(timer); window.removeEventListener("focus", reload) }
  }, [reload])

  const suggestions = useMemo(() => ({
    clientNames: [...new Set(clients.map(c => c.nombre).filter(Boolean))],
    clientPhones: [...new Set(clients.map(c => c.telefono).filter(Boolean))],
    repTypes: [...TIPO_REP.filter(t => t !== "Otro" && !tiposPropios.some(p => p.nombre.toLowerCase() === t.toLowerCase())), ...tiposPropios.map(t => t.nombre), "Otro"],
  }), [clients, tiposPropios])

  const stockLibre = useMemo(() => apartarParaTurnos(stock, turnos, compras), [stock, turnos, compras])

  return { loading, reload, errorCarga, compras, setCompras, servicios, setServicios, turnos, setTurnos, entregas, pagos, tiposPropios, setTipos, modelosPropios, setModelos, trabajos, avances, tiempos, viajes, consultas, registros, arrepentimientos, precios, setPrecios, reps, setReps, clients, setClients, ops, setOps, stock: stockLibre, setStock, gastos, setGastos, ...suggestions }
}
