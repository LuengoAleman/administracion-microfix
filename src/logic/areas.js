import { ESTADOS } from "../config/catalogs.js"
import { puede } from "./acceso.js"
import { falta } from "./presencia.js"
import { AREA, DIAS_ALERTA, PALABRAS_TIPO, REGLAS_TIPO } from "../config/areas.js"
const DIA = 86400000
// Activa: el equipo sigue en el local. En trabajo: todavía lo tiene el técnico.
export const estaActiva = r => r.estado !== "Entregado"
export const enTrabajo = r => ["Ingresado", "Diagnosticando", "Presupuestado", "En reparación"].includes(r.estado)
export const FINALES = ["Listo para retirar", "Cliente notificado", "Entregado"]
// Estados a los que cada persona puede pasar una orden. La base controla lo mismo (repuestos_y_caja.sql).
export function estadosPara(r, perfil) {
  if (puede(perfil, "administrar")) return ESTADOS
  const final = FINALES.includes(r.estado), si = new Set([r.estado])
  if (perfil.operario_id && r.operario_id === perfil.operario_id && !final) ["Diagnosticando", "En reparación", "Listo", "Sin solución"].forEach(e => si.add(e))
  if (puede(perfil, "recepcion")) {
    if (final || ["Ingresado", "Listo", "Sin solución"].includes(r.estado) || r.presupuesto_estado === "Rechazado") FINALES.forEach(e => si.add(e))
    if (r.estado === "Presupuestado" && r.presupuesto_estado !== "Rechazado") si.add("En reparación")
  }
  return ESTADOS.filter(e => si.has(e))
}
// Cerrar el trabajo de otro técnico es una asistencia: se pide el motivo. La base decide lo mismo (asistencia.sql)
export const intervieneEn = (r, estado, perfil) => enTrabajo(r) && !enTrabajo({ estado }) && !!r.operario_id && r.operario_id !== perfil?.operario_id && r.presupuesto_estado !== "Rechazado" && puede(perfil, "administrar")
export const textoCierre = r => [r.cerro_por && `Cerrada por ${r.cerro_por}${r.asistencia ? ` con asistencia de ${r.asistencia}` : ""}${r.asistencia_motivo ? ` (${r.asistencia_motivo})` : ""}`, r.entrego_por && `Entregada por ${r.entrego_por}`].filter(Boolean).join(" · ")
// Tipos agregados por el taller: tienen su propia área y su repuesto
let propios = {}
export const usarTiposPropios = lista => { propios = Object.fromEntries(lista.map(t => [t.nombre.toLowerCase(), { area: t.area, ...(t.categoria ? { categoria: t.categoria, pieza: t.nombre } : {}) }])) }
export function reglaTipo(tipo) {
  const propio = propios[String(tipo || "").trim().toLowerCase()]
  if (propio) return propio
  if (REGLAS_TIPO[tipo]) return REGLAS_TIPO[tipo]
  // Varias reparaciones juntas: manda la primera
  if (String(tipo || "").includes(" + ")) return reglaTipo(tipo.split(" + ")[0])
  const t = String(tipo || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  return REGLAS_TIPO[PALABRAS_TIPO.find(([patron]) => patron.test(t))?.[1]]
}
export const areaPorTipo = tipo => reglaTipo(tipo)?.area || "recepcion"
export const areaDe = r => AREA[r.area] ? r.area : !enTrabajo(r) ? "retiro" : areaPorTipo(r.tipo)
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
  if (!enTrabajo({ estado })) return actual === "envio" ? "envio" : "retiro"
  if ((actual === "retiro" || actual === "envio")) return areaPorTipo(r.tipo)
  return actual
}

// Elige, entre quienes están, a la persona del área con menos trabajo. Si toda el área falta, al más libre de los demás. Los asistentes solo si no hay nadie más.
export function elegirOperario(ops, reps, area, actualId = null) {
  const estan = ops.filter(o => !falta(o)), propio = ops.some(o => o.id === actualId && falta(o)) ? null : actualId || null
  if (ops.length === 1) return estan[0]?.id || null
  const esDel = o => o.area === area && !o.externo
  let delArea = estan.filter(esDel)
  if (delArea.some(o => o.id === propio)) return propio
  if (!delArea.length) { if (propio || !ops.some(esDel)) return propio; delArea = estan.filter(o => !o.externo); if (!delArea.length) return null }
  const titulares = delArea.filter(o => o.rol !== "Asistente")
  const carga = o => reps.filter(r => r.operario_id === o.id && enTrabajo(r)).length
  return [...(titulares.length ? titulares : delArea)].sort((a, b) => carga(a) - carga(b))[0].id
}
