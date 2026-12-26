// La impresora se recuerda en cada computadora o celular, porque cada puesto puede tener una distinta.
export const FORMATOS = [
  { id: "58", nombre: "Ticket 58 mm", clase: "termica", ancho: 58 },
  { id: "80", nombre: "Ticket 80 mm", clase: "termica", ancho: 80 },
  { id: "a4", nombre: "Hoja A4 (cliente y taller)", clase: "hoja", papel: "A4", doble: true },
  { id: "carta", nombre: "Hoja Carta (cliente y taller)", clase: "hoja", papel: "letter", doble: true },
  { id: "a5", nombre: "Hoja A5", clase: "hoja", papel: "A5" },
  { id: "otro", nombre: "Otro ancho de ticket", clase: "termica", ancho: 80 },
]
const CLAVE = "microfix-impresora"
export const leerImpresora = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || { id: "80" } } catch { return { id: "80" } } }
export const recordarImpresora = v => { try { localStorage.setItem(CLAVE, JSON.stringify(v)) } catch { /* sin almacenamiento */ } }
