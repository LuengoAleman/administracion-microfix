import test from "node:test"
import assert from "node:assert/strict"
import { TABS } from "../src/config/catalogs.js"
import { abajo, GRUPOS, ORDEN, porGrupos } from "../src/logic/menu.js"

test("ninguna pantalla queda afuera del menú ni repetida", () => {
  const ids = TABS.map(t => t.id).sort()
  assert.deepEqual(GRUPOS.flatMap(g => g[1]).sort(), ids); assert.deepEqual([...ORDEN].sort(), ids)
})
test("el teléfono muestra primero la pantalla con la que arranca cada uno", () => {
  assert.deepEqual(abajo(TABS, "compras").map(t => t.id), ["compras", "ingreso", "tareas", "reps"])
  assert.equal(abajo(TABS.slice(0, 2), "tareas").length, 2)
  assert.ok(porGrupos(TABS.filter(t => t.id === "stock")).length === 1)
})
