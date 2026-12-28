import { createContext, useContext } from "react"
// Tipos y modelos agregados por el taller. En la página pública no hay: queda la lista general
export const Catalogos = createContext({ tipos: [], modelos: [], repTypes: null, agregarTipo: null, agregarModelo: null })
export const useCatalogos = () => useContext(Catalogos)
