import test from "node:test"
import assert from "node:assert/strict"
import { conDeuda, demorado, recalcular, saldoDe, totalesCaja } from "../src/logic/cierre.js"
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

test("el monto escrito a mano se entiende con o sin puntos", async () => {
  const { leerMonto, conMonto, recalcular, sinPrecio } = await import("../src/logic/cierre.js")
  assert.deepEqual(["45000", "45.000", "$ 45.000,50", "0", "", "hola", null].map(leerMonto), [45000, 45000, 45000, 0, null, null, null])
  assert.deepEqual(conMonto({ recargo: 5000, costo_pieza: 15000 }, 60000), { precio_mo: 45000, precio_total: 65000 })
  assert.ok(sinPrecio({ precio_total: 0 }) && sinPrecio({}))
  for (const r of [{ precio_total: 1 }, { sin_reparacion: true }, { irreparable: true }, { presupuesto_estado: "Rechazado" }]) assert.ok(!sinPrecio(r))
})
test("la mano de obra es lo que queda del total después del repuesto y el recargo", () => {
  assert.equal(recalcular({ precio_total: 129000, precio_mo: 129000, costo_pieza: 0 }, { costo_pieza: 40000 }).precio_mo, 89000)
  assert.equal(recalcular({ precio_total: 0, precio_mo: 0, costo_pieza: 30000 }, { precio_total: 129000 }).precio_mo, 99000)
  assert.equal(recalcular({ precio_total: 105000, precio_mo: 0, recargo: 5000 }, { costo_pieza: 40000 }).precio_mo, 60000)
  assert.equal(recalcular({ precio_total: 0, precio_mo: 0 }, { costo_pieza: 40000 }).precio_total, 0)
  assert.equal(recalcular({ precio_total: 20000 }, { costo_pieza: 40000 }).precio_mo, 0)
})
