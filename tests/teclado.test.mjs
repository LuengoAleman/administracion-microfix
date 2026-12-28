import test from "node:test"
import assert from "node:assert/strict"
import { clienteMarcado } from "../src/logic/teclado.js"
import { areaPorTipo, reglaTipo, usarTiposPropios } from "../src/logic/areas.js"
test("Enter no elige a otro cliente parecido", () => {
  const l = [{ nombre: "Juan Pérez Gómez" }, { nombre: "Juan Perez" }]
  assert.equal(clienteMarcado(l, "juan perez"), 1)
  assert.equal(clienteMarcado(l.slice(0, 1), "Juan Perez"), 1) // cliente nuevo
  assert.equal(clienteMarcado(l, "jua"), 0)
  assert.equal(clienteMarcado(l, "30.111.222"), 0)
  assert.equal(clienteMarcado([], "zz"), 0)
})
test("los tipos del taller tienen su área y su repuesto", () => {
  usarTiposPropios([{ nombre: "Cambio de tapa trasera", area: "remanufactura", categoria: "Otros" }])
  assert.equal(areaPorTipo("cambio de tapa trasera"), "remanufactura"); assert.equal(reglaTipo("Cambio de tapa trasera").categoria, "Otros")
  usarTiposPropios([]); assert.equal(areaPorTipo("Cambio de tapa trasera"), "piezas")
})
