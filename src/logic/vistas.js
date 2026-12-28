import { enTrabajo, estaActiva } from "./areas.js"
// Las cuatro listas de Reparaciones. "En el local" junta todo lo que todavía no se llevaron
export const VISTAS = [
  { id: "local", nombre: "En el local", es: estaActiva },
  { id: "trabajo", nombre: "Reparando", es: enTrabajo },
  { id: "entregar", nombre: "Para entregar", es: r => estaActiva(r) && !enTrabajo(r) },
  { id: "entregadas", nombre: "Entregadas", es: r => !estaActiva(r) },
]
export const vistaDe = r => VISTAS.slice(1).find(v => v.es(r))
