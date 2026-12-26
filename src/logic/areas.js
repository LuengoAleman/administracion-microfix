import { AREA, DIAS_ALERTA, PALABRAS_TIPO, REGLAS_TIPO } from "../config/areas.js"
const DIA = 86400000
export const estaActiva = r => r.estado !== "Entregado" && r.estado !== "Sin solución"
export function reglaTipo(tipo) {
  if (REGLAS_TIPO[tipo]) return REGLAS_TIPO[tipo]
  const t = String(tipo || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  return REGLAS_TIPO[PALABRAS_TIPO.find(([patron]) => patron.test(t))?.[1]]
}
export const areaPorTipo = tipo => reglaTipo(tipo)?.area || "recepcion"
export const areaDe = r => AREA[r.area] ? r.area : r.estado === "Listo" ? "retiro" : areaPorTipo(r.tipo)
export const diasDesde = (fecha, ahora = Date.now()) => fecha ? Math.max(0, Math.floor((ahora - new Date(fecha).getTime()) / DIA)) : 0
export const diasEnArea = (r, ahora) => diasDesde(r.area_desde || r.created_at, ahora)
export const estaDemorada = (r, ahora) => estaActiva(r) && diasEnArea(r, ahora) >= DIAS_ALERTA
export const diasSinNovedad = (r, ahora) => diasDesde(r.ultima_novedad || r.created_at, ahora)
export const novedadesPendientes = (reps, ahora) => reps
  .filter(r => estaActiva(r) && diasSinNovedad(r, ahora) >= DIAS_ALERTA)
  .sort((a, b) => diasSinNovedad(b, ahora) - diasSinNovedad(a, ahora))

// Área que corresponde al pasar una orden a otro estado.
export function areaAlCambiarEstado(r, estado) {
  const actual = areaDe(r)
  if (estado === "Listo") return actual === "envio" ? "envio" : "retiro"
  if (estaActiva({ estado }) && (actual === "retiro" || actual === "envio")) return areaPorTipo(r.tipo)
  return actual
}

// Elige a la persona del área con menos trabajo. Los asistentes solo si no hay nadie más.
export function elegirOperario(ops, reps, area, actualId = null) {
  const delArea = ops.filter(o => o.area === area)
  if (!delArea.length || delArea.some(o => o.id === actualId)) return actualId || null
  const titulares = delArea.filter(o => o.rol !== "Asistente")
  const carga = o => reps.filter(r => r.operario_id === o.id && estaActiva(r)).length
  return [...(titulares.length ? titulares : delArea)].sort((a, b) => carga(a) - carga(b))[0].id
}
