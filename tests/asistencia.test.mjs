import test from "node:test"
import assert from "node:assert/strict"
import { intervieneEn, textoCierre } from "../src/logic/areas.js"
import { tareasDe } from "../src/logic/taller.js"
const jefe = { rol: "gerente", operario_id: "jose" }, r = { id: 1, estado: "En reparación", operario_id: "roger" }
test("cerrar la orden de otro es asistencia; la propia, avanzar o entregar una terminada, no", () => {
  assert.equal(intervieneEn(r, "Listo", jefe), true); assert.equal(intervieneEn({ ...r, estado: "Ingresado" }, "Entregado", jefe), true)
  assert.equal(intervieneEn(r, "Diagnosticando", jefe), false); assert.equal(intervieneEn({ ...r, operario_id: "jose" }, "Listo", jefe), false)
  assert.equal(intervieneEn({ ...r, estado: "Listo" }, "Entregado", jefe), false); assert.equal(intervieneEn({ ...r, operario_id: null }, "Listo", jefe), false)
  assert.equal(intervieneEn(r, "Listo", { rol: "tecnico", operario_id: "sonia" }), false)
})
test("el registro dice quién cerró, por qué y quién entregó", () => {
  assert.equal(textoCierre({ cerro_por: "José", asistencia: "gerencia", asistencia_motivo: "El técnico no está", entrego_por: "Denise" }), "Cerrada por José con asistencia de gerencia (El técnico no está) · Entregada por Denise")
  assert.equal(textoCierre({}), "")
})
test("gerencia ve las tareas de todos, también las que no tienen técnico", () => {
  const reps = [r, { id: 2, estado: "Ingresado", operario_id: null }, { id: 3, estado: "Entregado", operario_id: "roger" }]
  assert.equal(tareasDe(reps, "todos", []).length, 2); assert.equal(tareasDe(reps, "roger", []).length, 1)
})
