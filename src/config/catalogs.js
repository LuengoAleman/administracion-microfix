// WhatsApp del local, si todavía no se cargó otro en Precios y turnos
import { TALLER } from "./taller.js"
export const WHATSAPP = TALLER ? "" : "1131090866"
export const ESTADOS = ["Ingresado", "Diagnosticando", "Presupuestado", "En reparación", "Listo", "Sin solución", "Listo para retirar", "Cliente notificado", "Entregado"]
// Cómo se lee cada estado en pantalla
export const estadoTexto = e => ({ Ingresado: "Recibido", Listo: "Reparado", "Sin solución": "Irreparable", Entregado: "Retirado" })[e] || e

export const ESTADO_COLOR = {
  Ingresado: { bg: "rgba(122,128,153,.15)", text: "#9aa0b8", border: "rgba(122,128,153,.3)" },
  Diagnosticando: { bg: "rgba(255,179,71,.12)", text: "#ffb347", border: "rgba(255,179,71,.35)" },
  Presupuestado: { bg: "rgba(77,141,255,.12)", text: "#7fb0ff", border: "rgba(77,141,255,.35)" },
  "En reparación": { bg: "rgba(123,97,255,.12)", text: "#a58bff", border: "rgba(123,97,255,.35)" },
  Listo: { bg: "rgba(166,226,46,.12)", text: "#a6e22e", border: "rgba(166,226,46,.35)" },
  "Listo para retirar": { bg: "rgba(53,208,127,.14)", text: "#35d07f", border: "rgba(53,208,127,.4)" },
  "Cliente notificado": { bg: "rgba(34,211,238,.12)", text: "#22d3ee", border: "rgba(34,211,238,.35)" },
  Entregado: { bg: "rgba(0,200,120,.1)", text: "#00c878", border: "rgba(0,200,120,.3)" },
  "Sin solución": { bg: "rgba(255,77,109,.12)", text: "#ff4d6d", border: "rgba(255,77,109,.35)" },
}

export const TIPO_REP = ["Cambio de pantalla", "Cambio de vidrio", "Batería", "Conector de carga", "Cambio de tapa", "Vidrio de cámara", "Arreglo de marco", "Cámara", "Auricular/Micrófono", "Señal", "Wi-Fi / Bluetooth", "Placa / Componentes", "Recuperación de datos", "Software", "Limpieza química", "Otro"]
export const MARCAS = ["Apple", "Samsung", "Motorola", "Xiaomi", "LG", "Huawei", "Nokia", "OPPO", "Realme", "Otro"]
export const CATS_STOCK = ["Pantallas", "Vidrios", "Baterías", "Conectores", "Cámaras", "Herramientas", "Insumos", "Otros"]
export const CATS_GASTO = ["Repuesto", "Herramienta", "Insumo", "Alquiler", "Servicios", "Publicidad", "Repuesto dañado", "Otro"]

export const TABS = [
  { id: "guia", icon: "🎓", label: "Mi guía" },
  { id: "tareas", icon: "🛠️", label: "Mis tareas" },
  { id: "ingreso", icon: "➕", label: "Ingresar equipo" },
  { id: "agenda", icon: "📅", label: "Turnos" },
  { id: "envios", icon: "🛵", label: "Envíos" },
  { id: "guardia", icon: "🚨", label: "Guardia 24 h" },
  { id: "dashboard", icon: "⚡", label: "General" },
  { id: "reps", icon: "🔧", label: "Reparaciones" },
  { id: "compras", icon: "🛒", label: "Compras" },
  { id: "caja", icon: "💵", label: "Caja" },
  { id: "clients", icon: "👥", label: "Clientes" },
  { id: "ops", icon: "🧑‍🔧", label: "Operarios" },
  { id: "stock", icon: "📦", label: "Stock" },
  { id: "finanzas", icon: "💰", label: "Finanzas" },
  { id: "versiones", icon: "🧩", label: "Versión" },
  { id: "empresa", icon: "🏢", label: "Mi empresa" },
  { id: "config", icon: "⚙️", label: "Precios y turnos" },
  { id: "equipo", icon: "🛡️", label: "Usuarios" },
  { id: "ayuda", icon: "🙋", label: "Pepe" },
  { id: "cuenta", icon: "🔐", label: "Mi cuenta" },
]
