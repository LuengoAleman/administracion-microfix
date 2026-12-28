// Traslados: buscar un equipo, llevarlo o pasar a buscar un repuesto
export const TIPO_VIAJE = {
  retiro: { icono: "📤", texto: "Retirar", boton: "Confirmar retiro", hecho: "Retiro confirmado" },
  entrega: { icono: "📥", texto: "Entregar", boton: "Confirmar entrega", hecho: "Entrega confirmada" },
  compra: { icono: "🛒", texto: "Buscar repuesto", boton: "Confirmar retiro", hecho: "Repuesto retirado" },
}
export const CARAS_VIAJE = { fachada: ["🏠", "Frente del lugar", "Que se vea la puerta y el número. Sin personas."], frente: ["📱", "Frente del teléfono", "Pantalla entera, con buena luz y sin reflejo."], dorso: ["🔙", "Dorso del teléfono", "Que se vean las cámaras y los golpes, si hay."] }
export const fotosQueLleva = v => v.tipo === "compra" ? ["fachada"] : ["fachada", "frente", "dorso"]
export const porHacer = v => ["Pendiente", "En camino"].includes(v.estado)
export const vieneAlLocal = v => v.tipo === "retiro" && !!v.confirmado_el && !v.recibido_el
export const ordenarViajes = (l, yo) => [...l].sort((a, b) => (b.mensajero === yo) - (a.mensajero === yo) || !!b.prioridad - !!a.prioridad || new Date(a.desde || a.created_at) - new Date(b.desde || b.created_at))
export const ESTADO_VIAJE = { Pendiente: ["Por salir", "#ffb347"], "En camino": ["En camino", "#7fb0ff"], "Por aceptar": ["Falta que el cliente acepte", "#ffb347"], Aceptado: ["Aceptado por el cliente", "#35d07f"], Objetado: ["El cliente no está de acuerdo", "#ff8fa3"], Cerrado: ["Cerrado", "#a3a9bf"], Cancelado: ["Cancelado", "#a3a9bf"] }
export const textoAceptar = (v, link, nombre) => `Hola${nombre ? ` ${nombre}` : ""}! ${v.tipo === "entrega" ? "Te entregamos" : "Ya retiramos"} tu ${v.equipo}. Mirá las fotos que sacó el mensajero y aceptalas para cerrar el traslado${link ? `:\n${link}` : ". Están en el link de tu turno, el mismo donde pagaste la seña."}`
export const AVISO_FOTOS = "El mensajero le saca 2 fotos a tu teléfono, frente y dorso, y una al frente del lugar. Las ves en tu orden y las aceptás: así queda claro cómo salió y se cierra el traslado."
