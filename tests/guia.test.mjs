import test from "node:test"
import assert from "node:assert/strict"
import { avance, incompletas, ladosDe, nivelInicial, tareasDe, TAREAS } from "../src/logic/guia.js"
import { puedeVer } from "../src/logic/acceso.js"
const asistente = { rol: "asistente" }, tecnico = { rol: "tecnico", operario_id: "x" }, gerente = { rol: "gerente", operario_id: "x" }
test("cada persona ve solo tareas de pantallas a las que puede entrar", () => {
  for (const p of [asistente, tecnico, gerente, { rol: "stock" }]) for (const t of tareasDe(p)) assert.ok(puedeVer(t.tab, p), `${p.rol} ${t.id}`)
  assert.deepEqual(ladosDe(asistente), ["admin"]); assert.deepEqual(ladosDe(tecnico), ["tecnico"]); assert.deepEqual(ladosDe(gerente), ["admin", "tecnico"]); assert.deepEqual(ladosDe({ rol: "tecnico" }), [])
})
test("ante la duda da más ayuda", () => {
  assert.deepEqual(nivelInicial(tecnico, { diagnostico: 3, repuesto: 3, terminado: 2 }), { tecnico: 2 })
  assert.deepEqual(nivelInicial(asistente, {}), { admin: 1 })
})
test("propone subir solo cuando practicó todo", () => {
  const h = Object.fromEntries(TAREAS.map(t => [t.id, 3]))
  assert.equal(avance(tecnico, { tecnico: 1, hechos: h }, "tecnico").listo, true)
  const a = avance(tecnico, { tecnico: 1, hechos: { ...h, repuesto: 0 } }, "tecnico"); assert.equal(a.listo, false); assert.equal(a.siguiente.id, "repuesto")
  assert.equal(avance(tecnico, { tecnico: 3, hechos: h }, "tecnico").siguiente, undefined)
})
test("órdenes incompletas", () => {
  const ok = { estado: "Ingresado", cliente_tel: "11", modelo: "A32", descripcion: "no carga", operario_id: "x" }
  assert.equal(incompletas([ok, { estado: "Entregado" }]).length, 0)
  assert.deepEqual(incompletas([{ ...ok, cliente_tel: "", operario_id: null }])[0].falta, ["celular", "quién lo repara"])
})
