import { compraAbierta } from "./compras.js"
// Todo lo que tiene la herramienta. Lo básico (órdenes, clientes, fotos, precios y avisos) está siempre
export const MODULOS = {
  tareas: ["Tareas por técnico", "Cada técnico ve lo suyo y carga diagnóstico y presupuesto."],
  turnos: ["Turnos por la web", "El cliente reserva, paga la seña y elige retiro a domicilio."],
  caja: ["Caja diaria", "Cobros, señas y cierre con diferencias."],
  equipo: ["Usuarios y permisos", "Cada persona entra con su cuenta y toca solo lo que le corresponde."],
  gremio: ["Clientes del gremio", "Otros técnicos y locales que te mandan equipos, separados del cliente final."],
  repuestos: ["Stock y compras", "Qué hay, qué falta pedir y quién tiene cada repuesto."],
  areas: ["Tablero por áreas", "Una columna por sector, con alerta a los 3 días."],
  finanzas: ["Finanzas", "Ingresos, gastos y ganancia del negocio."],
  guardia: ["Guardia 24 horas", "Equipos mojados con retiro, pago previo y técnico de turno."],
  externos: ["Técnicos externos", "Equipos que mandás a reparar afuera, con los días que llevan."],
}
export const BASE = ["Orden paso a paso con fotos", "Etiqueta con QR y orden en PDF", "Clientes y precios", "Aviso por WhatsApp con link al estado"]
const V2 = ["tareas", "turnos", "caja", "equipo", "gremio"], V3 = [...V2, "repuestos", "areas"], V4 = Object.keys(MODULOS)
export const VERSIONES = {
  1: { nombre: "Taller en casa", para: "1 persona, por WhatsApp y sin stock", modulos: [] },
  2: { nombre: "Local chico", para: "2 o 3 personas", modulos: V2 },
  3: { nombre: "Taller con equipo", para: "4 a 6 personas, con áreas y repuestos", modulos: V3 },
  4: { nombre: "Estructura completa", para: "7 o más personas, varias áreas y externos", modulos: V4 },
}
export const PREGUNTAS = [
  { id: "personas", texto: "¿Cuántas personas trabajan en el taller?", opciones: [[1, "Solo yo"], [2, "2 o 3"], [3, "4 a 6"], [4, "7 o más"]] },
  { id: "equipos", texto: "¿Cuántos equipos entran por semana?", opciones: [[1, "Hasta 10"], [2, "11 a 25"], [3, "26 a 50"], [4, "Más de 50"]] },
  { id: "extras", texto: "¿Qué usan hoy, aunque sea en papel?", varias: true, opciones: ["repuestos", "turnos", "caja", "gremio", "guardia", "externos"].map(k => [k, MODULOS[k][0]]) },
]
// Manda la cantidad de personas; mucho movimiento sube un escalón. Lo que ya usan se suma aparte
export function recomendar({ personas = 1, equipos = 1, extras = [] }) {
  const version = Math.min(4, Math.max(personas, equipos - 1))
  return { version, modulos: V4.filter(m => VERSIONES[version].modulos.includes(m) || extras.includes(m)) }
}
export const usa = (perfil, modulo) => !perfil?.modulos || perfil.modulos.includes(modulo)
export const MODULO_DE = { tareas: "tareas", agenda: "turnos", envios: "turnos", guardia: "guardia", caja: "caja", equipo: "equipo", ops: "equipo", compras: "repuestos", stock: "repuestos", dashboard: "areas", finanzas: "finanzas" }
// Trabajo abierto que quedaría escondido al sacar un módulo. No se borra nada
export function quedaPendiente(modulos, { compras = [], turnos = [], entregas = [] }) {
  const n = (l, t) => l.length ? `${t} (${l.length})` : ""
  return [!modulos.includes("repuestos") && n(compras.filter(compraAbierta), "compras abiertas"), !modulos.includes("repuestos") && n(entregas.filter(e => ["Entregado", "A devolver"].includes(e.estado)), "repuestos sin cerrar"), !modulos.includes("turnos") && n(turnos.filter(t => !t.guardia && ["A confirmar", "Confirmado"].includes(t.estado)), "turnos por atender"), !modulos.includes("guardia") && n(turnos.filter(t => t.guardia && ["A confirmar", "Confirmado"].includes(t.estado)), "guardias en curso")].filter(Boolean)
}
const AVISAR = ["Presupuestado", "Listo", "Sin solución", "Listo para retirar"]
// Equipos que cambiaron de estado después del último aviso al cliente
export const porAvisar = reps => reps.filter(r => AVISAR.includes(r.estado) && r.presupuesto_estado !== "Rechazado" && r.estado_desde && (!r.ultima_novedad || new Date(r.ultima_novedad) < new Date(r.estado_desde))).sort((a, b) => new Date(a.estado_desde) - new Date(b.estado_desde))
