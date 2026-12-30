import test from "node:test"
import assert from "node:assert/strict"
import { GUIAS, guiaDistinta, tipoGuia } from "../src/logic/guiaTecnica.js"
import { buscarTareas } from "../src/logic/taller.js"
test("la guía sigue la falla del equipo y no solo el título", () => {
  const s21 = { tipo: "Batería", descripcion: "reinicios constanste", estado: "Diagnosticando" }
  assert.equal(tipoGuia(s21), "A diagnosticar"); assert.equal(guiaDistinta(s21), true)
  assert.equal(tipoGuia({ ...s21, estado: "En reparación" }), "Batería"); assert.equal(tipoGuia({ ...s21, descripcion: "dura poco" }), "Batería")
  assert.equal(tipoGuia({ tipo: "goilpe oplaca", estado: "En reparación" }), "Placa / Componentes"); assert.equal(tipoGuia({ tipo: "No enciende no carga", estado: "Ingresado" }), "A diagnosticar")
  assert.equal(tipoGuia({ tipo: "Cambio de pantalla + Cambio de tapa", estado: "Ingresado" }), "Cambio de pantalla"); assert.equal(tipoGuia({ tipo: "Algo raro", estado: "Ingresado" }), "Algo raro")
  assert.ok(GUIAS["Batería"].pasos.every(p => !/^(Revisar que no esté|Colocar la nueva)/.test(p)))
})
test("buscar encuentra por modelo, cliente, orden y falla, sin acentos", () => {
  const t = [{ r: { nro_orden: "ORD-0018", marca: "Samsung", modelo: "s21fe", cliente_nombre: "Guillermo Pérez", tipo: "Batería", descripcion: "reinicios" } }, { r: { nro_orden: "ORD-0031", marca: "Samsung", modelo: "A15", cliente_nombre: "Mariano", tipo: "Cambio de vidrio" } }]
  for (const x of ["S21", "perez", "18", "samsung reinicios"]) assert.deepEqual(buscarTareas(t, x).map(y => y.r.modelo), ["s21fe"], x)
  assert.equal(buscarTareas(t, "").length, 2); assert.equal(buscarTareas(t, "s24").length, 0)
})
