import test from "node:test"
import assert from "node:assert/strict"
import { conDeuda, demorado, saldoDe, totalesCaja } from "../src/logic/cierre.js"
test("caja: suma por medio, resta egresos e ignora anulados", () => {
  const t = totalesCaja([{ tipo: "Ingreso", medio: "Efectivo", monto: 100 }, { tipo: "Egreso", medio: "Efectivo", monto: 30 }, { tipo: "Ingreso", medio: "Transferencia", monto: 50 }, { tipo: "Ingreso", medio: "Efectivo", monto: 999, anulado: "error" }])
  assert.equal(t.efectivo, 70); assert.equal(t.total, 120)
})
test("saldo y deudas", () => {
  assert.equal(saldoDe({ id: 1, precio_total: 100 }, { 1: 40 }), 60)
  assert.equal(conDeuda([{ id: 1, estado: "Entregado", precio_total: 100 }, { id: 2, estado: "Entregado", precio_total: 100 }], { 1: 40, 2: 100 }).length, 1)
})
test("repuesto sin aclarar llama la atención a los 2 días", () => {
  const h = d => new Date(Date.now() - d * 86400000).toISOString()
  assert.equal(demorado({ estado: "Entregado", created_at: h(1) }), false)
  assert.equal(demorado({ estado: "A devolver", created_at: h(3) }), true)
  assert.equal(demorado({ estado: "Usado", created_at: h(9) }), false)
})
