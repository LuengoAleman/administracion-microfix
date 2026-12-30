import { useCallback, useEffect, useState } from "react"
import { anotarAvance, empezarTrabajo, pausarTrabajo } from "../services/trabajoService.js"
import { textoError } from "../utils/errores.js"
// Reloj que avanza solo mientras hay algo en curso
export function useAhora(activo, cada = 1000) {
  const [ahora, setAhora] = useState(Date.now())
  useEffect(() => { if (!activo) return; setAhora(Date.now()); const t = setInterval(() => setAhora(Date.now()), cada); return () => clearInterval(t) }, [activo, cada])
  return ahora
}
export function useTrabajo({ reload, toast }) {
  const [ocupado, setOcupado] = useState(false)
  const hacer = useCallback(async (fn, aviso) => {
    setOcupado(true); const { error } = await fn(); if (!error) await reload(); setOcupado(false)
    if (error) { toast(textoError(error), "err"); return false }
    if (aviso) toast(aviso); return true
  }, [reload, toast])
  return { ocupado, empezar: (r, minutos) => hacer(() => empezarTrabajo(r.id, minutos), "Cronómetro en marcha"), pausar: (novedad, falta) => hacer(() => pausarTrabajo(novedad, falta), "En pausa. Novedad anotada"), avance: (id, tipo, texto, mas, aviso) => hacer(() => anotarAvance(id, tipo, texto, mas), aviso) }
}
