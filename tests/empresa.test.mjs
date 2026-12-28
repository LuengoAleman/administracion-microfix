import test from "node:test"
import assert from "node:assert/strict"
import { cuitValido, linkRed, linkSeguro, revisarEmpresa } from "../src/logic/empresa.js"
import { armarMarca, colorMarca, leerEstado, resumenMarcas, SIN_DANOS, textoEstado } from "../src/logic/marcas.js"
test("los links de la empresa no llevan a otro lado", () => {
  assert.equal(linkRed("instagram", "@microfix_ar"), "https://www.instagram.com/microfix_ar")
  assert.equal(linkRed("instagram", "https://instagram.com/microfix_ar"), "https://instagram.com/microfix_ar")
  assert.equal(linkRed("instagram", "https://malo.com/instagram.com"), ""); assert.equal(linkRed("facebook", "https://nofacebook.com/x"), "")
  assert.equal(linkSeguro("javascript:alert(1)"), ""); assert.equal(linkSeguro("http://mpago.la/x"), ""); assert.equal(linkSeguro("mpago.la/x"), "https://mpago.la/x")
})
test("revisa los datos antes de guardar", () => {
  assert.ok(cuitValido("20-12345678-6")); assert.ok(!cuitValido("20-12345678-9"))
  assert.equal(revisarEmpresa({ nombre: "Microfix", telefono: "11 3109 0866" }), ""); assert.match(revisarEmpresa({ nombre: "Microfix", telefono: "011 15 3109 0866" }), /WhatsApp/); assert.match(revisarEmpresa({ nombre: "M", link_pago: "http://x.com" }), /https/)
})
test("varios daños a la vez y detalle escrito", () => {
  assert.deepEqual(leerEstado("Pantalla rajada, Mojado, botón hundido"), { sel: ["Pantalla rajada", "Mojado"], otro: "botón hundido" })
  assert.equal(textoEstado({ sel: ["Marco rayado", "Mojado"], otro: " tapa floja " }), "Marco rayado, Mojado, tapa floja"); assert.deepEqual(leerEstado(SIN_DANOS), { sel: [SIN_DANOS], otro: null })
  const m = armarMarca({ x: .5, y: .5 }, { x: .5, y: .5 }, "Rajado + Otro", "sin botón")
  assert.equal(resumenMarcas([{ cara: "frente", marcas: [m, { tipo: "Roto + Rayado", nota: "" }] }]), "Frente: Rajado: sin botón, Roto + Rayado"); assert.equal(colorMarca("Roto + Rayado"), colorMarca("Roto"))
})
test("a54 5g muestra primero el Samsung", async () => {
  const { aplanar, buscarModelos } = await import("../src/logic/modelos.js")
  const l = aplanar({ OPPO: [["A54 5G", ""]], Samsung: [["Galaxy A54 5G", "SM-A546E"]] })
  assert.equal(buscarModelos(l, "a54 5g")[0].marca, "Samsung")
})
