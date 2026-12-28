import { useCallback, useEffect, useState } from "react"
import { guardarNivel, miGuia, ocultarAyuda } from "../services/guiaService.js"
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
  // Cada persona decide qué ayudas ya no necesita; queda guardado en su usuario
  async function cambiarAyuda(cual, ocultar) {
    const { data, error } = await ocultarAyuda(cual, ocultar)
    if (error) return toast(textoError(error), "err")
    setGuia(g => ({ ...g, ocultas: data })); toast(ocultar ? "No la mostramos más. La recuperás en Mi guía" : "La ayuda vuelve a aparecer")
  }
  return { guia, cambiarAyuda, cambiarNivel, recargarGuia: cargar }
}
