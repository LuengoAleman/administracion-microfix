import { useCallback, useEffect, useState } from "react"
import { guardarNivel, miGuia } from "../services/guiaService.js"
import { textoError } from "../utils/errores.js"
// undefined: cargando · null: no disponible (la app sigue andando sin guía)
export function useGuia(tab, toast) {
  const [guia, setGuia] = useState(undefined)
  const cargar = useCallback(() => miGuia().then(({ data, error }) => setGuia(g => error ? g ?? null : data)), [])
  useEffect(() => { cargar() }, [tab])
  async function cambiarNivel(n) {
    const { error } = await guardarNivel(n)
    if (error) return toast(textoError(error), "err")
    setGuia(g => ({ ...g, ...n })); toast("Listo, ajustamos la ayuda")
  }
  return { guia, cambiarNivel, recargarGuia: cargar }
}
