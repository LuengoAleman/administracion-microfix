import test from "node:test"
import assert from "node:assert/strict"
import { elegirOperario } from "../src/logic/areas.js"
import { conPresencia, falta, nombreCon, paraFecha } from "../src/logic/presencia.js"
import { textoError } from "../src/utils/errores.js"
const ops = [{ id: "roger", nombre: "Roger", area: "piezas", motivo: "no está viniendo" }, { id: "benja", nombre: "Benja", area: "piezas", motivo: "no tiene usuario" }, { id: "jose", nombre: "José", area: "microelectronica" }, { id: "sonia", nombre: "Sonia", area: "remanufactura", motivo: "" }]
test("nunca se propone a quien no está", () => {
  assert.equal(elegirOperario(ops, [], "microelectronica"), "jose")
  assert.equal(elegirOperario(ops, [{ operario_id: "jose", estado: "Ingresado" }], "piezas"), "sonia")
  assert.notEqual(elegirOperario(ops, [], "piezas", "roger"), "roger")
  assert.equal(elegirOperario(ops.map(o => ({ ...o, motivo: "x" })), [], "piezas"), null)
  assert.equal(elegirOperario([{ id: "solo" }], [], "piezas"), "solo"); assert.equal(elegirOperario(ops, [], "recepcion"), null)
})
test("para otro día se descarta solo a quien no está viniendo", () => {
  const l = paraFecha([{ id: 1, motivo: "hoy no inició sesión" }, { id: 2, ausente: true, motivo: "no está viniendo" }], "2099-01-01T12:00:00Z")
  assert.equal(falta(l[0]), false); assert.equal(falta(l[1]), true)
})
test("la presencia viene de la base y se muestra con el motivo", () => {
  const l = conPresencia([{ id: "a", nombre: "Ana" }, { id: "b", nombre: "Beto" }], [{ operario_id: "a", motivo: "hoy no inició sesión" }, { operario_id: "b", motivo: null }])
  assert.equal(nombreCon(l[0]), "Ana · hoy no inició sesión"); assert.equal(nombreCon(l[1]), "Beto")
})
test("los errores dicen qué pasó", () => {
  assert.match(textoError({ code: "22P02", message: "invalid input syntax" }), /mal escrito/); assert.match(textoError({ message: "Failed to fetch" }), /conexión/); assert.match(textoError({ code: "P0001", message: "Falta confirmar si se usó o se devuelve el repuesto de ORD-1" }), /Lo usé/)
})
