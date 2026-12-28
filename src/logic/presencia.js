import { diaDe, today } from "../utils/formatters.js"
// `motivo` lo informa la base (presencia.sql). Sin motivo, está para trabajar
export const conPresencia = (ops, lista) => lista ? ops.map(o => ({ ...o, motivo: lista.find(p => p.operario_id === o.id)?.motivo || "" })) : ops
export const falta = o => !!(o && (o.motivo || o.ausente))
export const nombreCon = o => falta(o) ? `${o.nombre} · ${o.motivo || "no está viniendo"}` : o.nombre
// Para un turno de otro día no se puede saber quién va a entrar: solo se descarta a quien no está viniendo
export const paraFecha = (ops, inicio) => !inicio || diaDe(inicio) <= today() ? ops : ops.map(o => ({ ...o, motivo: "" }))
// ¿Hay alguien usando la pantalla? Una computadora prendida sola no cuenta como presente
let uso = Date.now()
if (typeof window !== "undefined") for (const e of ["pointerdown", "keydown"]) window.addEventListener(e, () => { uso = Date.now() }, { passive: true })
export const enUso = () => document.visibilityState === "visible" && Date.now() - uso < 600000
