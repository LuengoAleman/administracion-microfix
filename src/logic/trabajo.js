import { puede } from "./acceso.js"
import { reglaTipo } from "./areas.js"
import { ordenUrgente } from "./urgencia.js"
// Minutos de mano de obra para empezar. Cuando el taller junta 3 trabajos medidos de un tipo, manda su propio promedio
const MINUTOS = { "Cambio de pantalla": 45, "Cambio de vidrio": 120, "Batería": 35, "Conector de carga": 50, "Cambio de tapa": 45, "Vidrio de cámara": 30, "Arreglo de marco": 90, "Señal": 120, "Wi-Fi / Bluetooth": 120, "A diagnosticar": 45, "Cámara": 35, "Auricular/Micrófono": 40, "Placa / Componentes": 120, "Recuperación de datos": 120, "Software": 60, "Limpieza química": 90 }
export function estimadoDe(tipo, reales = []) {
  if (String(tipo || "").includes(" + ") && !reales.some(x => x.tipo === tipo)) return tipo.split(" + ").reduce((a, t) => a + estimadoDe(t, reales), 0)
  const real = reales.find(x => x.tipo === tipo)
  if (real) return Math.max(10, Math.ceil(real.minutos / 5) * 5)
  return MINUTOS[tipo] || (reglaTipo(tipo)?.area === "microelectronica" ? 120 : 60)
}
const ms = f => new Date(f).getTime()
export const minutosDe = (trabajos, ahora = Date.now()) => trabajos.reduce((a, t) => a + Math.max(0, (t.fin ? ms(t.fin) : ahora) - ms(t.inicio)), 0) / 60000
// Trabaja en la orden quien la tiene, o administración cuando interviene. La base controla lo mismo
export const trabajaEn = (r, perfil) => !!perfil?.operario_id && (r.operario_id === perfil.operario_id || puede(perfil, "administrar"))
export const novedadOk = t => String(t || "").trim().length >= 5
// Qué falta para dar por terminado un equipo. "" si está completo
export const faltaInforme = (diagnostico, fotos) => String(diagnostico || "").trim().length < 10 ? "Escribí el diagnóstico: qué tenía y qué se hizo" : !fotos.some(f => ["diagnostico", "final"].includes(f.momento)) ? "Sacá al menos una foto del trabajo" : ""
export const enCurso = (trabajos, operarioId) => trabajos.find(t => t.operario_id === operarioId && !t.fin)
export const duracion = m => { const n = Math.round(m); return n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ""}` }
export const reloj = m => { const s = Math.floor(m * 60), d = n => String(n).padStart(2, "0"); return `${Math.floor(s / 3600)}:${d(Math.floor(s / 60) % 60)}:${d(s % 60)}` }

// Cuándo preguntar cómo va: a la mitad, al cumplirse el tiempo y después cada media hora. Una respuesta vale por ese tramo
export function tocaPreguntar(t, total, ahora = Date.now()) {
  if (!t || t.fin) return ""
  const sin = (ahora - ms(t.ultima)) / 60000
  if (total >= t.estimado) return sin >= Math.min(30, Math.max(10, t.estimado * .25)) ? "vencido" : ""
  return total >= t.estimado * .5 && sin >= t.estimado * .4 ? "mitad" : ""
}
// Cuánto trabajo tiene cada técnico: lo que está haciendo, lo que espera y sus turnos de hoy
export function cargaDe(o, { reps, turnos = [], trabajos = [], tiempos = [] }, ahora = Date.now()) {
  const pendientes = reps.filter(r => r.operario_id === o.id && ["Ingresado", "Diagnosticando", "En reparación"].includes(r.estado))
  const falta = r => Math.max(10, estimadoDe(r.tipo, tiempos) - minutosDe(trabajos.filter(t => t.reparacion_id === r.id), ahora))
  const hoy = turnos.filter(t => t.operario_id === o.id && t.estado === "Confirmado" && !t.guardia && ms(t.inicio) > ahora - 3600000 && ms(t.inicio) < ahora + 12 * 3600000)
  const t = enCurso(trabajos, o.id), minutos = pendientes.reduce((a, r) => a + falta(r), 0) + hoy.reduce((a, x) => a + x.minutos, 0)
  return { op: o, tareas: pendientes.length, turnos: hoy.length, minutos, urgentes: pendientes.filter(ordenUrgente).length, trabajando: t ? { t, r: reps.find(r => r.id === t.reparacion_id), total: minutosDe(trabajos.filter(x => x.reparacion_id === t.reparacion_id), ahora) } : null, libre: !t && !pendientes.length && !hoy.length }
}
export const textoCarga = c => c.libre ? "libre" : [c.trabajando && "trabajando ahora", c.tareas > 0 && `${c.tareas} tarea${c.tareas > 1 ? "s" : ""}`, c.turnos > 0 && `${c.turnos} turno${c.turnos > 1 ? "s" : ""}`, c.minutos > 0 && `~${duracion(c.minutos)}`].filter(Boolean).join(", ")
export function miDia(trabajos, avances, reps, operarioId, ahora = Date.now()) {
  const dia = f => new Date(f).toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }), hoy = dia(ahora), mios = trabajos.filter(t => t.operario_id === operarioId && dia(t.inicio) === hoy)
  return { minutos: minutosDe(mios, ahora), equipos: new Set(mios.map(t => t.reparacion_id)).size, terminados: reps.filter(r => r.operario_id === operarioId && r.estado_desde && dia(r.estado_desde) === hoy && ["Listo", "Sin solución", "Listo para retirar", "Cliente notificado", "Entregado"].includes(r.estado)).length, trabas: avances.filter(a => a.operario_id === operarioId && a.tipo === "trabado" && dia(a.created_at) === hoy).length }
}
