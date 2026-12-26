// Mismas reglas que la base (supabase/precios.sql): "S24+" no es "S24"; "A54" sirve para "A54 5G" si no hay un precio aparte
const clave = (t, conRed) => String(t || "").toLowerCase().replace(/\+/g, " plus ").replace(conRed ? /\b(galaxy|samsung|motorola|xiaomi|apple)\b/g : /\b(galaxy|samsung|motorola|xiaomi|apple|4g|5g|lte)\b/g, "").replace(/[^a-z0-9]/g, "")
export function precioLista(precios, tipo, marca, modelo) {
  if (!modelo) return null
  const l = (precios || []).filter(p => p.visible && p.tipo === tipo && p.marca.toLowerCase() === String(marca || "").toLowerCase() && clave(p.modelo) === clave(modelo))
  return l.find(p => clave(p.modelo, true) === clave(modelo, true)) || l[0] || null
}
// Cómo se le cuenta cada servicio al cliente: primero su problema y después la solución
const VENTA = {
  "Cambio de pantalla": ["📱", "Pantalla rota o sin imagen", "Te ponemos una nueva y volvés a usarlo", "con pantalla nueva"],
  "Batería": ["🔋", "La batería no dura", "Batería nueva para dejar de vivir enchufado", "con batería nueva"],
  "Conector de carga": ["⚡", "No carga o hace falso contacto", "Lo limpiamos y probamos: a veces no hace falta cambiarlo", "cargando bien otra vez"],
  "Cámara": ["📷", "La cámara no funciona o sale borroso", "Volvé a sacar fotos nítidas", "sacando fotos otra vez"],
  "Limpieza química": ["💧", "Se mojó", "Cuanto antes lo traigas, mejor: no lo prendas ni lo cargues", "limpio y revisado por dentro"],
}
export function ventaDe(s) {
  const v = VENTA[s.tipo]
  return v ? { icono: v[0], problema: v[1], solucion: v[2], logro: v[3] } : { icono: "🔧", problema: s.nombre, solucion: "", logro: "reparado" }
}
