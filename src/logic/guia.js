import { SIN_MODELO } from "./compras.js"
import { puede, puedeVer } from "./acceso.js"

export const NIVELES = { 1: ["Inicial", "Paso a paso en cada pantalla"], 2: ["En marcha", "La ayuda queda a un toque"], 3: ["Avanzado", "Sin explicaciones"] }
export const VECES = { 2: 3, 3: 15 } // cuántas veces hay que hacer cada tarea para proponer el nivel siguiente
export const LADO = { tecnico: "Técnico", admin: "Administrativo" }

// Cada tarea del taller: para qué sirve, cómo se hace, el error más común y cómo se pregunta en el análisis
export const TAREAS = [
  { id: "ingreso", lado: "admin", tab: "ingreso", permiso: "recepcion", titulo: "Ingresar un equipo", pregunta: "Recibir un equipo y anotar todo en la orden",
    porque: "La orden es la prueba de cómo entró el equipo y evita que falten datos.",
    pasos: ["Buscá al cliente por nombre o DNI. Si no está, tocá «Cliente nuevo».", "Sacale una foto de cada lado, sin funda, y marcá los golpes delante del cliente. Devolvele funda, chip y bandeja.", "Seguí la prueba guiada: encendido, carga y tacto. Preguntá si deja la clave. Escribí lo que cuenta el cliente y lo que ves vos. Al lado de cada detalle tocá lo que quiere reparar.", "Leele las condiciones, tocá «Crear orden» y dale el comprobante.", "Imprimí la etiqueta y pegásela al equipo en el momento."],
    error: "Recibir el equipo sin foto. Si después aparece un golpe, no hay cómo demostrarlo." },
  { id: "aviso", lado: "admin", tab: "reps", permiso: "recepcion", titulo: "Avisarle al cliente", pregunta: "Contarle al cliente cómo va su reparación",
    porque: "Si le avisás antes, no llama para preguntar. El mensaje lleva un link donde mira el estado solo.",
    pasos: ["Buscá la orden en Reparaciones.", "Tocá el botón verde de WhatsApp: el mensaje ya viene escrito.", "Mandalo. La app anota que ya le avisaste."],
    error: "Escribirle por afuera de la app: nadie más sabe que ya se le avisó." },
  { id: "turno", lado: "admin", tab: "agenda", permiso: "turnos", titulo: "Confirmar un turno", pregunta: "Revisar una seña y confirmar un turno",
    porque: "El técnico ve el turno recién cuando lo confirmás.",
    pasos: ["Abrí «Ver comprobante».", "Fijate que la plata haya entrado en la cuenta, no solo que exista la foto.", "Tocá «Confirmar». El cliente recibe el aviso por WhatsApp."],
    error: "Confirmar mirando solo la captura: se puede falsificar." },
  { id: "compra", lado: "admin", tab: "compras", permiso: "compras", titulo: "Comprar un repuesto", pregunta: "Pedir un repuesto y registrar que llegó",
    porque: "Un repuesto sin pedir frena la reparación y nadie se entera.",
    pasos: ["Mirá la lista a primera hora.", "Cuando lo pediste, tocá «Ya lo pedí».", "Cuando lo tenés en la mano, elegí qué técnico va a reparar y tocá «Llegó»: recibe el repuesto y la orden.", "Dáselo al técnico y tocá «Entregar»: se descuenta del stock."],
    error: "Dar el repuesto sin tocar «Entregar»: el stock queda mal y se pierde." },
  { id: "cobro", lado: "admin", tab: "reps", permiso: "caja", titulo: "Cobrar", pregunta: "Cobrar y anotar cómo pagó el cliente",
    porque: "Lo que no se anota no aparece al cerrar la caja.",
    pasos: ["En la orden tocá «Cobrar».", "Revisá el saldo: la seña ya está descontada.", "Elegí cómo paga. Si se lleva el equipo, tocá «Cobrar y entregar»."],
    error: "Elegir mal el medio de pago: la caja no cierra a la noche." },
  { id: "cierre", lado: "admin", tab: "caja", permiso: "caja", titulo: "Cerrar la caja", pregunta: "Contar la plata y cerrar la caja del día",
    porque: "Si falta plata, se sabe el mismo día y no a fin de mes.",
    pasos: ["Contá los billetes antes de mirar el total de la app.", "Tocá «Cerrar mi caja» y escribí lo que contaste.", "Si hay diferencia, anotá por qué y confirmá."],
    error: "Dejarlo para mañana: después nadie se acuerda de la diferencia." },
  { id: "diagnostico", lado: "tecnico", tab: "tareas", operario: true, titulo: "Diagnosticar y presupuestar", pregunta: "Escribir el diagnóstico y pasar el presupuesto",
    porque: "Lo que escribís es lo que ve el cliente y lo que defiende tu trabajo.",
    pasos: ["Abrí la primera tarea de «Para hacer ahora».", "Escribí o dictá el diagnóstico, solo para el equipo.", "Escribí «Para el cliente» sin palabras técnicas.", "Tocá «Diagnóstico listo»: quien atiende le pone precio y lo manda. Si atendés vos, cargá el precio y tocá «Enviar presupuesto»."],
    error: "Poner detalles internos en el cuadro del cliente." },
  { id: "repuesto", lado: "tecnico", tab: "tareas", operario: true, titulo: "Cerrar un repuesto", pregunta: "Informar si usaste o devolviste un repuesto",
    porque: "Hasta que lo cierres, el repuesto figura a tu nombre.",
    pasos: ["Cuando recepción te lo da, aparece en tus tareas.", "Si lo pusiste, tocá «Lo usé».", "Si no hizo falta, tocá «Lo devuelvo» y escribí por qué."],
    error: "Guardarlo en el cajón: queda como faltante a tu nombre." },
  { id: "terminado", lado: "tecnico", tab: "tareas", operario: true, titulo: "Terminar una reparación", pregunta: "Marcar un equipo como reparado o irreparable",
    porque: "Recién ahí recepción sabe que puede avisarle al cliente.",
    pasos: ["Probá carga, pantalla, audio, cámara y señal.", "Escribí o dictá el diagnóstico (también podés traer tus novedades) y sacá la foto final: sin eso no se puede terminar.", "Tocá «Reparado». Si no se pudo, escribí por qué y tocá «Irreparable»."],
    error: "Dejarlo listo en la mesa sin marcarlo: a los 3 días salta como demorado." },
]
export const tareasDe = perfil => TAREAS.filter(t => puedeVer(t.tab, perfil) && (t.operario ? !!perfil.operario_id : puede(perfil, t.permiso)))
export const ladosDe = perfil => ["admin", "tecnico"].filter(l => tareasDe(perfil).some(t => t.lado === l))
// Promedio para abajo: ante la duda, más ayuda
export function nivelInicial(perfil, respuestas) {
  return Object.fromEntries(ladosDe(perfil).map(l => { const r = tareasDe(perfil).filter(t => t.lado === l).map(t => respuestas[t.id] || 1); return [l, Math.floor(r.reduce((a, b) => a + b, 0) / r.length)] }))
}
export const nivelDe = (guia, lado) => guia?.[lado] || 1
export function avance(perfil, guia, lado) {
  const nivel = nivelDe(guia, lado), meta = VECES[nivel + 1] || VECES[3], lista = tareasDe(perfil).filter(t => t.lado === lado).map(t => ({ ...t, hechas: Math.min(guia?.hechos?.[t.id] || 0, meta) }))
  return { nivel, meta, lista, listo: nivel < 3 && lista.length > 0 && lista.every(t => t.hechas >= meta), siguiente: nivel < 3 ? [...lista].sort((a, b) => a.hechas - b.hechas).find(t => t.hechas < meta) : undefined }
}
// Órdenes abiertas con datos que en papel se solían olvidar
export function incompletas(reps) {
  return reps.filter(r => !["Entregado", "Cliente notificado"].includes(r.estado)).map(r => ({ r, falta: [!String(r.cliente_tel || "").trim() && "celular", (!String(r.modelo || "").trim() || r.modelo === SIN_MODELO) && "modelo", !String(r.descripcion || "").trim() && "qué contó el cliente", !r.operario_id && "quién lo repara"].filter(Boolean) })).filter(x => x.falta.length)
}
