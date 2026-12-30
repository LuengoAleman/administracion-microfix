// Áreas del taller. Para cambiar un nombre, color o reparto, se toca solo este archivo.
export const DIAS_ALERTA = 3
export const AREAS = [
  { id: "recepcion", label: "Recepción", icon: "📥", color: "#4d8dff" },
  { id: "microelectronica", label: "Microelectrónica", icon: "🔬", color: "#a58bff" },
  { id: "remanufactura", label: "Remanufactura", icon: "♻️", color: "#ff9540" },
  { id: "piezas", label: "Cambio de piezas", icon: "🔩", color: "#22d3ee" },
  { id: "envio", label: "Envío", icon: "🚚", color: "#f5d547" },
  { id: "retiro", label: "Retiro", icon: "✅", color: "#35d07f" },
]
export const AREA = Object.fromEntries(AREAS.map(a => [a.id, a]))

// Los tipos se escriben a mano ("Cambio de Bateria", "mojado"...): se reconocen por palabras, en este orden.
// Es el mismo reparto que usa supabase/actualizacion_tablero.sql para las órdenes viejas.
export const PALABRAS_TIPO = [
  [/vidrio|glass/, "Cambio de vidrio"],
  [/pantalla|modulo|display/, "Cambio de pantalla"],
  [/bateria/, "Batería"],
  [/conector|pin de carga/, "Conector de carga"],
  [/camara/, "Cámara"],
  [/microfono|auricular|parlante|tapa|boton/, "Pieza menor"],
  [/placa|microsold|microelec|ic de|mojad|quimic|encend|senal|flash|sistema|software|datos|fpc|cuenta/, "Placa / Componentes"],
]

// Qué área y qué categoría de stock le corresponde a cada tipo de reparación.
export const REGLAS_TIPO = {
  "Cambio de pantalla": { area: "piezas", categoria: "Pantallas", pieza: "Pantalla" },
  "Cambio de vidrio": { area: "remanufactura", categoria: "Vidrios", pieza: "Vidrio" },
  "Batería": { area: "piezas", categoria: "Baterías", pieza: "Batería" },
  "Conector de carga": { area: "piezas", categoria: "Conectores", pieza: "Conector de carga" },
  "Cámara": { area: "piezas", categoria: "Cámaras", pieza: "Cámara" },
  "Auricular/Micrófono": { area: "piezas", categoria: "Otros", pieza: "Auricular/Micrófono" },
  // "nombre" evita confundir en Otros una tapa con un auricular del mismo modelo
  "Cambio de tapa": { area: "piezas", categoria: "Otros", pieza: "Tapa trasera", nombre: /tapa/ },
  "Vidrio de cámara": { area: "piezas", categoria: "Otros", pieza: "Vidrio de cámara", nombre: /(vidrio|cristal|lente).*camara/ },
  "Arreglo de marco": { area: "remanufactura" },
  "Señal": { area: "microelectronica" },
  "Wi-Fi / Bluetooth": { area: "microelectronica" },
  "A diagnosticar": { area: "microelectronica" },
  "Limpieza química": { area: "microelectronica" },
  "Pieza menor": { area: "piezas" },
  "Placa / Componentes": { area: "microelectronica" },
  "Recuperación de datos": { area: "microelectronica" },
  "Software": { area: "microelectronica" },
}
