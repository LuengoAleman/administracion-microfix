import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { comasComunes, corregirDictado, enPartes, juntar, juntarFrases, textoNovedades } from "../src/logic/dictado.js"
test("el dictado reconoce las palabras del taller sin romper otras", () => {
  assert.equal(corregirDictado("se le reemplazó el pe eme i ce por un donante"), "Se le reemplazó el PMIC por un donante")
  assert.equal(corregirDictado("corto en  ve bus y el i c de carga"), "Corto en VBUS y el IC de carga")
  assert.equal(corregirDictado("cambié el clip micrófono"), "Cambié el clip micrófono"); assert.equal(corregirDictado(""), "")
  assert.equal(juntar("hola ", "", " chau"), "hola chau")
})
test("cada pausa cierra una frase y las siglas quedan bien", () => {
  assert.equal(juntarFrases("se cambió el PMIC", "medí consumo"), "se cambió el PMIC. Medí consumo"); assert.equal(juntarFrases("Listo.", "sigo"), "Listo. Sigo")
  assert.equal(juntarFrases("primero,", "después"), "primero, después"); assert.equal(juntarFrases("", "hola"), "hola")
  assert.equal(corregirDictado("cambié el ic del usb en el iphone"), "Cambié el IC del USB en el iPhone"); assert.equal(corregirDictado("cinc y cebolla"), "Cinc y cebolla")
})
test("las comas comunes salen solas, sin ningún servicio pago", () => {
  assert.equal(comasComunes("En este caso lo que hice fue reparar reemplazar mejor dicho el PMIC. Una vez finalizado seguiremos con las pruebas"), "En este caso, lo que hice fue reparar reemplazar, mejor dicho, el PMIC. Una vez finalizado, seguiremos con las pruebas")
  // Lo que escribió de verdad el teléfono en el taller
  assert.equal(comasComunes("En este caso lo que hice fue reparar reemplazar Mejor dicho el PMIC principal por un donante una vez finalizado Seguiremos con las pruebas"), "En este caso, lo que hice fue reparar reemplazar, mejor dicho, el PMIC principal por un donante. Una vez finalizado, seguiremos con las pruebas")
  assert.equal(comasComunes("Una vez terminado PMIC nuevo"), "Una vez terminado, PMIC nuevo"); assert.equal(comasComunes("probar, una vez listo, la carga"), "probar, una vez listo, la carga")
  assert.equal(comasComunes("carga pero lento"), "carga, pero lento"); assert.equal(comasComunes("ya, pero no"), "ya, pero no"); assert.equal(comasComunes(comasComunes("va, es decir, anda")), "va, es decir, anda")
})
test("una novedad larga se guarda entera, en partes", () => {
  const largo = "palabra ".repeat(200).trim(), p = enPartes(largo)
  assert.ok(p.length > 1 && p.every(x => x.length <= 500)); assert.equal(p.join(" "), largo); assert.deepEqual(enPartes("  "), [])
})
test("las novedades arman el diagnóstico en orden y solo de esa orden", () => {
  const a = [{ id: 3, reparacion_id: 1, tipo: "nota", texto: "Se cambió el PMIC." }, { id: 1, reparacion_id: 1, tipo: "nota", texto: "Consumo alto" }, { id: 2, reparacion_id: 2, tipo: "nota", texto: "Otro" }, { id: 4, reparacion_id: 1, tipo: "paso", texto: "Foto" }]
  assert.equal(textoNovedades(a, 1), "Consumo alto. Se cambió el PMIC")
})
test("la web permite el micrófono propio", () => assert.match(fs.readFileSync(new URL("../vercel.json", import.meta.url), "utf8"), /microphone=\(self\)/))
