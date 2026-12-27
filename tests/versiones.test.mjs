import test from "node:test"
import assert from "node:assert/strict"
import { inicioDe, puedeVer } from "../src/logic/acceso.js"
import { ladosDe } from "../src/logic/guia.js"
import { porAvisar, quedaPendiente, recomendar, VERSIONES } from "../src/logic/versiones.js"
const g = m => ({ rol: "gerente", operario_id: "x", modulos: m })
test("cada versión muestra más que la anterior y siempre hay pantalla de inicio", () => {
  const tabs = ["tareas", "ingreso", "agenda", "dashboard", "reps", "compras", "caja", "clients", "ops", "stock", "finanzas", "equipo", "config", "versiones"]
  const n = [1, 2, 3, 4].map(v => tabs.filter(t => puedeVer(t, g(VERSIONES[v].modulos))).length)
  assert.ok(n[0] < n[1] && n[1] < n[2] && n[2] < n[3], n.join())
  assert.equal(puedeVer("stock", g([])), false); assert.equal(puedeVer("versiones", { rol: "administrador" }), false); assert.equal(puedeVer("stock", { rol: "tecnico" }), true)
  for (const v of [1, 2, 3, 4]) for (const rol of ["gerente", "asistente", "tecnico", "stock"]) { const p = { rol, operario_id: "x", modulos: VERSIONES[v].modulos }, i = inicioDe(p); assert.ok(!i || puedeVer(i, p)) }
  assert.ok(ladosDe(g([])).includes("admin"))
})
test("recomienda según personas y suma lo que ya usan", () => {
  assert.equal(recomendar({ personas: 1, equipos: 1 }).version, 1)
  const m = recomendar({ personas: 3, equipos: 2, extras: ["guardia"] }); assert.equal(m.version, 3); assert.ok(m.modulos.includes("guardia") && !m.modulos.includes("finanzas"))
  assert.equal(recomendar({ personas: 1, equipos: 4 }).version, 3)
})
test("avisa si al sacar una función queda trabajo abierto", () => {
  assert.deepEqual(quedaPendiente([], { compras: [{ estado: "Pendiente" }], turnos: [{ estado: "Confirmado" }] }), ["compras abiertas (1)", "turnos por atender (1)"])
  assert.deepEqual(quedaPendiente(VERSIONES[4].modulos, { compras: [{ estado: "Pendiente" }] }), [])
})
test("novedades: solo lo que cambió después del último aviso", () => {
  const r = { estado: "Listo para retirar", estado_desde: "2026-12-27T10:00:00Z" }
  assert.equal(porAvisar([r]).length, 1); assert.equal(porAvisar([{ ...r, ultima_novedad: "2026-12-27T11:00:00Z" }]).length, 0); assert.equal(porAvisar([{ ...r, estado: "En reparación" }]).length, 0)
})
