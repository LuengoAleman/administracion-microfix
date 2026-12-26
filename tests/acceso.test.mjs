import test from "node:test"
import assert from "node:assert/strict"
import { celularInternacional, problemaClave, puedeVer } from "../src/logic/acceso.js"
test("contraseñas débiles se rechazan", () => {
  assert.ok(problemaClave("corta1", "corta1"))
  assert.ok(problemaClave("solamenteletras", "solamenteletras"))
  assert.ok(problemaClave("microfix2026", "microfix2026"))
  assert.ok(problemaClave("girasol-verde-88", "otra"))
  assert.equal(problemaClave("girasol-verde-88", "girasol-verde-88"), "")
})
test("celular argentino a formato internacional", () => {
  for (const t of ["11 2345-6789", "+54 9 11 2345 6789", "541123456789", "011 2345 6789"]) assert.equal(celularInternacional(t), "+5491123456789")
  assert.equal(celularInternacional("2345"), "")
})
test("pestañas por rol", () => {
  assert.equal(puedeVer("finanzas", "tecnico"), false)
  assert.equal(puedeVer("equipo", "administrador"), false)
  assert.equal(puedeVer("equipo", "gerente"), true)
  assert.equal(puedeVer("config", "administrador"), false)
  assert.equal(puedeVer("compras", "tecnico"), false)
  assert.equal(puedeVer("finanzas", "stock"), false)
  assert.equal(puedeVer("agenda", "asistente"), true)
})
