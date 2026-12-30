import test from "node:test"
import assert from "node:assert/strict"
import { nombreCalidad, porVersion, versionDe } from "../src/logic/proveedores.js"
const P = "Cambio de pantalla", B = "Batería"
test("incell (LCD) y OLED nunca se mezclan, y lo que no está claro se avisa", () => {
  for (const c of ["Incell full hd (ic removible)", "Incell / jk", "Incell premium · con marco"]) assert.equal(versionDe(P, c), "Incell (LCD)")
  for (const c of ["Oled rj / pzx diagnostico", "Jcid oled soft diag", "Svc oled", "Big oled · con marco"]) assert.equal(versionDe(P, c), "OLED")
  assert.equal(versionDe(P, "Fhd sunlong"), ""); assert.equal(versionDe(P, "Service pack · con marco"), "Original")
  const g = porVersion(P, [{ calidad: "Incell" }, { calidad: "Oled" }, { calidad: "Fhd sunlong" }])
  assert.deepEqual(g.map(x => x.precios.length), [1, 1, 1]); assert.match(g[2].titulo, /no aclara/)
  assert.equal(nombreCalidad("Incell · con marco · últimas unidades"), "Incell (LCD) · con marco"); assert.equal(nombreCalidad("Oled gx (ic removible)"), "OLED gx (ic removible)")
  assert.equal(nombreCalidad(nombreCalidad("Incell full hd")), "Incell (LCD) full hd"); assert.equal(versionDe(P, nombreCalidad("Incell full hd")), "Incell (LCD)")
})
test("las baterías se separan por marca", () => {
  assert.deepEqual(["Ampsentrix", "Foxconn (diagnostico)", "Jcid (diagnostico)", "Maximus (diagnostico)", "Calidad original", "Alternativa (diagnostico)", ""].map(c => versionDe(B, c)), ["Ampsentrix", "Foxconn", "JCID", "Maximus", "Service pack", "Alternativa", ""])
  assert.deepEqual(porVersion(B, [{ calidad: "Foxconn" }, { calidad: "Ampsentrix" }, { calidad: "" }]).map(g => g.version), ["Ampsentrix", "Foxconn", ""])
  assert.equal(porVersion("Conector de carga", [{ calidad: "x" }]).length, 1)
})
