// Mismas reglas que la base (supabase/precios.sql): "S24+" no es "S24"; "A54" sirve para "A54 5G" si no hay un precio aparte
const clave = (t, conRed) => String(t || "").toLowerCase().replace(/\+/g, " plus ").replace(conRed ? /\b(galaxy|samsung|motorola|xiaomi|apple)\b/g : /\b(galaxy|samsung|motorola|xiaomi|apple|4g|5g|lte)\b/g, "").replace(/[^a-z0-9]/g, "")
export function precioLista(precios, tipo, marca, modelo) {
  if (!modelo) return null
  const l = (precios || []).filter(p => p.visible && p.tipo === tipo && p.marca.toLowerCase() === String(marca || "").toLowerCase() && clave(p.modelo) === clave(modelo))
  return l.find(p => clave(p.modelo, true) === clave(modelo, true)) || l[0] || null
}
// Cada falla con sus propias opciones. enUso: si el cliente puede estar usando ese mismo teléfono para pedir el turno
const VENTA = {
  "Cambio de pantalla": { icono: "📱", problema: "Pantalla rota", solucion: "Te ponemos una nueva y volvés a usarlo", logro: "con pantalla nueva", pregunta: "¿Cómo está la pantalla?", opciones: ["Vidrio roto, pero se ve", "Manchas o rayas", "No da imagen", "No responde al tacto"], ejemplo: "Se cayó de la mesa" },
  "Batería": { icono: "🔋", problema: "Reemplazo de batería", solucion: "Batería nueva para dejar de vivir enchufado", logro: "con batería nueva", enUso: true, pregunta: "¿Qué hace la batería?", opciones: ["Dura poco", "Se apaga sola", "Está hinchada"], ejemplo: "Se apaga cuando llega al 30%" },
  "Conector de carga": { icono: "⚡", problema: "Carga deficiente", solucion: "Lo limpiamos y probamos: a veces no hace falta cambiarlo", logro: "cargando bien otra vez", pregunta: "¿Qué pasa al enchufarlo?", opciones: ["No carga nada", "Hay que mover el cable", "Carga muy lento"], ejemplo: "Probé con otro cable y sigue igual" },
  "Limpieza química": { icono: "💧", problema: "Equipo mojado", solucion: "Cuanto antes lo traigas, mejor: no lo prendas ni lo cargues", logro: "limpio y revisado por dentro", pregunta: "¿Qué pasó?", opciones: ["Se mojó hoy", "Se mojó hace días", "Todavía enciende", "Ya no enciende"], ejemplo: "Se cayó al agua" },
  "Placa / Componentes": { icono: "🔌", problema: "No enciende", solucion: "Lo revisamos y te decimos qué tiene", logro: "revisado a fondo", pregunta: "¿Cómo empezó?", opciones: ["Después de un golpe", "Se apagó de golpe", "Queda en el logo", "Ya lo abrieron antes"], ejemplo: "Lo dejé cargando y no prendió más" },
  "Cámara": { icono: "📷", problema: "Cámara con falla", solucion: "Volvé a sacar fotos nítidas", logro: "sacando fotos otra vez", enUso: true, pregunta: "¿Qué cámara falla?", opciones: ["La de atrás", "La de adelante", "Sale borroso", "Vidrio de la cámara roto"], ejemplo: "La pantalla queda negra al abrir la cámara" },
}
export const ventaDe = s => VENTA[s.tipo] || { icono: "🔧", problema: s.nombre, solucion: "", logro: "reparado", enUso: true, opciones: [], ejemplo: "Contanos qué le pasa" }
// Placa y equipos mojados no tienen un tiempo fijo
export const sinTiempoFijo = s => ["Placa / Componentes", "Limpieza química"].includes(s?.tipo)

// Precio del gremio: el mismo redondeo que usa la base (gremio.sql)
export const conDescuento = (precio, pct) => pct > 0 ? Math.round(Number(precio || 0) * (1 - pct / 100) / 100) * 100 : Number(precio) || 0
