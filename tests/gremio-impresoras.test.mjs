import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { aplanar, modelosEnPistas } from "../src/logic/modelos.js"
import { conDescuento } from "../src/logic/precios.js"
import { lugarEtiqueta, ordenar, pasarVieja, PLANCHAS } from "../src/utils/impresoras.js"
test("precio del gremio", () => { assert.equal(conDescuento(120000, 30), 84000); assert.equal(conDescuento(55000, 30), 38500); assert.equal(conDescuento(99990, 0), 99990); assert.equal(conDescuento(null, 30), 0) })
test("impresoras: valores raros vuelven a algo que funciona y se respeta lo elegido antes", () => {
  const v = ordenar({ comprobante: { tipo: "x", ancho: 9999 }, etiqueta: { tipo: "hoja", plancha: "zz", lugar: 500 } })
  assert.deepEqual(v.comprobante, { tipo: "termica", ancho: 80, papel: "A4", copias: 2 }); assert.equal(v.etiqueta.lugar, 0)
  assert.equal(ordenar(pasarVieja({ id: "58" })).comprobante.ancho, 58); assert.equal(ordenar(pasarVieja({ id: "a5" })).comprobante.papel, "A5"); assert.equal(ordenar(null).comprobante.ancho, 80)
})
test("las planchas entran en una A4 y la etiqueta avanza hasta volver a empezar", () => {
  for (const [k, p] of Object.entries(PLANCHAS)) {
    const u = lugarEtiqueta({ tipo: "hoja", plancha: k, lugar: p.cols * p.filas - 1 }); assert.ok(u.x + u.w <= 210.1 && u.y + u.h <= 297.1, k); assert.equal(u.siguiente, 0)
  }
})
const lista = aplanar(JSON.parse(readFileSync(new URL("../public/modelos.json", import.meta.url))))
test("cruza lo que encuentra Google con la lista de modelos", () => {
  const p = (...t) => t.map(texto => ({ texto, peso: 1 }))
  assert.equal(modelosEnPistas(lista, { pistas: p("iPhone 13 Pro Max azul usado", "Apple iPhone 13 Pro Max - 128GB") })[0].modelo, "iPhone 13 Pro Max")
  assert.equal(modelosEnPistas(lista, { pistas: p("iPhone 13 Pro Max azul") }).length, 1)
  assert.match(modelosEnPistas(lista, { pistas: p("Funda Samsung A54 5G negra", "Galaxy A54 review") })[0].modelo, /A54/)
  assert.match(modelosEnPistas(lista, { texto: "SAMSUNG SM-A546E Made in Vietnam" })[0].modelo, /A54/)
  assert.deepEqual(modelosEnPistas(lista, { pistas: p("Smartphone", "telefono celular 2024") }), [])
})
