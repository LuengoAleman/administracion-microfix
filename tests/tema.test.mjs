import test from "node:test"
import assert from "node:assert/strict"
import { contraste, coloresDe, FONDOS, leerTema, PALETAS, TEMA_BASE, variablesDe } from "../src/logic/tema.js"
import { VISTAS, vistaDe } from "../src/logic/vistas.js"
import { ESTADOS } from "../src/config/catalogs.js"
test("cualquier color de marca se lee en el panel, en la web y en el PDF", () => {
  const colores = [...PALETAS.map(p => p[1].principal), "#000000", "#ffffff", "#1a1a6e", "#ffff00", "#7a0000"]
  for (const principal of colores) for (const fondo of Object.keys(FONDOS)) {
    const c = coloresDe({ principal, fondo }), v = variablesDe({ principal, fondo })
    assert.ok(contraste(c.accent, c.surface2) >= 4.5 && contraste(c.accent, c.bg) >= 4.5, principal + fondo); assert.ok(contraste(c.sobreBlanco, "#ffffff") >= 4.5, principal)
    if (v["--w-marca"]) assert.ok(contraste(v["--w-marca"], v["--w-tinta"]) >= 4.5, principal)
  }
  for (const f of Object.values(FONDOS)) assert.ok(contraste(f.sub, f.surface2) >= 4.5, f.nombre)
})
test("sin tema, o con uno roto, quedan los colores de fábrica", () => {
  assert.deepEqual(leerTema(null), TEMA_BASE); assert.deepEqual(leerTema({ principal: "red;}", fondo: "negro" }), TEMA_BASE); assert.deepEqual(variablesDe(undefined), {})
})
test("con marca naranja, urgente y advertencia no se confunden con ella", () => {
  const v = variablesDe({ principal: "#ff7a00", fondo: "negro" }); assert.equal(v["--c-accent2"], "#ff4d5e"); assert.equal(v["--c-warn"], "#ffd84d")
})
test("cada estado aparece en una sola lista además de En el local", () => {
  for (const estado of ESTADOS) { assert.equal(VISTAS.slice(1).filter(v => v.es({ estado })).length, 1, estado); assert.ok(vistaDe({ estado })) }
  assert.equal(vistaDe({ estado: "Listo" }).nombre, "Para entregar")
})
