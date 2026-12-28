import { useMemo } from "react"
import { usarTiposPropios } from "../logic/areas.js"
import { borrarModelo, borrarTipo, crearModelo, crearTipo } from "../services/catalogosService.js"
import { textoError } from "../utils/errores.js"
// Lo que agrega una persona lo ve enseguida todo el taller
export function useCatalogosTaller({ tiposPropios, setTipos, modelosPropios, setModelos, repTypes, toast }) {
  return useMemo(() => {
    const sumar = set => fila => set(l => { const n = [...l.filter(x => x.id !== fila.id), fila]; if (set === setTipos) usarTiposPropios(n); return n })
    const agregar = (crear, set) => async x => {
      const { data, error } = await crear(x)
      if (data) { sumar(set)(data); toast("Agregado a la lista"); return true }
      // Otra persona ya lo agregó: sirve igual
      if (error?.code === "23505") return true
      toast(textoError(error), "err"); return false
    }
    const quitar = (borrar, set) => async id => {
      const { data, error } = await borrar(id)
      if (error || !data?.length) return toast(error ? textoError(error) : "Solo el gerente puede quitarlo", "err")
      set(l => { const n = l.filter(x => x.id !== id); if (set === setTipos) usarTiposPropios(n); return n })
    }
    return { tipos: tiposPropios, modelos: modelosPropios, repTypes, agregarTipo: agregar(crearTipo, setTipos), agregarModelo: agregar(crearModelo, setModelos), quitarTipo: quitar(borrarTipo, setTipos), quitarModelo: quitar(borrarModelo, setModelos) }
  }, [tiposPropios, modelosPropios, repTypes])
}
