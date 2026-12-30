import test from "node:test"
import assert from "node:assert/strict"
import { faltaInforme, novedadOk, trabajaEn } from "../src/logic/trabajo.js"
test("toma el tiempo quien tiene la orden, o gerencia si interviene", () => {
  const r = { operario_id: "benja" }
  assert.equal(trabajaEn(r, { rol: "tecnico", operario_id: "benja" }), true)
  assert.equal(trabajaEn(r, { rol: "tecnico", operario_id: "sonia" }), false)
  assert.equal(trabajaEn(r, { rol: "gerente", operario_id: "jose" }), true)
  assert.equal(trabajaEn(r, { rol: "gerente", operario_id: null }), false)
  assert.equal(trabajaEn({ operario_id: null }, { rol: "tecnico", operario_id: null }), false)
})
test("no se pausa sin novedad ni se termina sin diagnóstico y foto", () => {
  assert.equal(novedadOk("  ok "), false); assert.equal(novedadOk("Cambié el pin"), true)
  assert.match(faltaInforme("", [{ momento: "final" }]), /diagnóstico/)
  assert.match(faltaInforme("Conector sulfatado, se cambió", [{ momento: "ingreso" }]), /foto/)
  assert.equal(faltaInforme("Conector sulfatado, se cambió", [{ momento: "final" }]), "")
})
