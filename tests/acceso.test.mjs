import test from "node:test"
import assert from "node:assert/strict"
import { inicioDe, celularInternacional, problemaClave, puedeVer } from "../src/logic/acceso.js"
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
test("cada rol ve solo su área", () => {
  const ve = (rol, extra) => ["tareas", "ingreso", "agenda", "dashboard", "reps", "compras", "clients", "ops", "stock", "finanzas", "caja", "config", "equipo", "cuenta"].filter(t => puedeVer(t, { rol, ...extra }))
  assert.deepEqual(ve("tecnico"), ["tareas", "stock", "cuenta"])
  assert.deepEqual(ve("asistente"), ["ingreso", "agenda", "reps", "compras", "clients", "stock", "caja", "cuenta"])
  assert.deepEqual(ve("stock"), ["compras", "stock", "cuenta"])
  assert.equal(ve("administrador").includes("equipo"), false)
  assert.equal(ve("gerente").length, 14)
})
test("el gerente da y quita poderes", () => {
  assert.equal(puedeVer("dashboard", { rol: "asistente", permisos: ["general"] }), true)
  assert.equal(puedeVer("ingreso", { rol: "asistente", permisos: ["general"] }), false)
  assert.equal(puedeVer("finanzas", { rol: "administrador", permisos: [] }), false)
  assert.equal(puedeVer("equipo", { rol: "administrador", permisos: ["administrar"] }), false)
  assert.equal(inicioDe({ rol: "asistente", permisos: ["compras"] }), "compras")
})
