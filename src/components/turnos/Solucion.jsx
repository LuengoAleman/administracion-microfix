import { SIN_MODELO } from "../../logic/compras.js"
import { sinTiempoFijo, ventaDe } from "../../logic/precios.js"
import { C } from "../../styles/theme.js"
import { fmtMoney } from "../../utils/formatters.js"

const suave = "#a3a9bf"
const CALIDADES = [[true, "Calidad superior", "Colores y brillo más parecidos a la original"], [false, "Calidad compatible", "Buena opción para gastar menos"]]
// Primero lo que se resuelve y la garantía; después el valor, claro y con todo lo que incluye
export function Solucion({ s, f, valor, poner }) {
  const sinModelo = f.modelo === SIN_MODELO, v = ventaDe(s), limpieza = s.tipo === "Limpieza química", revision = s.tipo === "Placa / Componentes"
  const monto = (f.mejor && valor?.mejor) || valor?.precio
  const incluye = [
    limpieza ? "Apertura, limpieza y revisión completa" : revision ? "Revisión completa con diagnóstico" : "Repuesto y colocación incluidos",
    !limpieza && !revision && (valor?.garantia_dias ? `Garantía escrita de ${valor.garantia_dias} días` : "Garantía por escrito"),
    revision && "Lo que reparamos lleva garantía por escrito",
    valor?.minutos && !sinModelo && !sinTiempoFijo(s) && `Listo en unos ${valor.minutos} minutos`,
    "Si aparece otra cosa, te avisamos antes. No avanzamos sin tu OK",
  ].filter(Boolean)
  return <section aria-label="Tu solución" style={{ border: `1px solid ${C.accent}`, borderRadius: 14, padding: 16, marginTop: 16 }}>
    <div style={{ fontSize: 19, fontWeight: 800, lineHeight: 1.3 }}>{v.icono} Tu {sinModelo ? "teléfono" : `${f.marca === "Apple" ? "" : `${f.marca} `}${f.modelo}`}, {v.logro}</div>
    <ul style={{ listStyle: "none", padding: 0, margin: "12px 0", lineHeight: 1.5 }}>{incluye.map(x => <li key={x} style={{ display: "flex", gap: 8, marginBottom: 6 }}><b style={{ color: C.accent }}>✓</b><span>{x}</span></li>)}</ul>
    {valor?.mejor > 0 && <div role="group" aria-label="Calidad de la pantalla" style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>{CALIDADES.map(([m, n, d]) => <button key={n} type="button" aria-pressed={f.mejor === m} onClick={() => poner({ mejor: m })} style={{ display: "flex", gap: 10, alignItems: "center", textAlign: "left", background: f.mejor === m ? C.surface2 : "none", border: `1px solid ${f.mejor === m ? C.accent : C.border}`, borderRadius: 10, padding: 12, color: C.text, fontFamily: "inherit", fontSize: 14, cursor: "pointer" }}><span style={{ flex: 1 }}><b>{n}</b><span style={{ display: "block", fontSize: 12, color: suave }}>{d}</span></span><span>{fmtMoney(m ? valor.mejor : valor.precio)}</span></button>)}</div>}
    <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 10, fontSize: 14 }}>
      {!valor ? "Buscando el valor..." : monto > 0 && !sinModelo ? <>Todo incluido: <b style={{ fontSize: 17 }}>{fmtMoney(monto)}</b><div style={{ fontSize: 12, color: suave }}>Valor aproximado. Lo confirmamos al revisar tu equipo.</div></> : sinModelo ? "Miramos tus fotos y te pasamos el valor antes de confirmar el turno." : "Te pasamos el valor antes de confirmar el turno."}
      {s.sena > 0 && <div style={{ marginTop: 6 }}>Reservás con {fmtMoney(s.sena)}, que se descuentan del total.</div>}
    </div>
  </section>
}
