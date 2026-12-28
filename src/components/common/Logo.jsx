import { useEffect, useState } from "react"
import { tallerPublico } from "../../services/versionesService.js"
import { C } from "../../styles/theme.js"
let pedido
export function useEmpresa() {
  const [e, setE] = useState(null)
  useEffect(() => { (pedido ||= tallerPublico().then(({ data }) => data)).then(setE) }, [])
  return e
}
const iniciales = n => !n || n === "Microfix" ? "MX" : n.trim().split(/\s+/).map(x => x[0]).join("").slice(0, 2).toUpperCase()
// El logo que cargó el gerente, sobre blanco para que se vea cualquiera. Si no hay, las iniciales
export function Logo({ empresa, alto = 60, style }) {
  if (empresa?.logo) return <img src={empresa.logo} alt={empresa.nombre || "Logo"} style={{ height: alto, maxWidth: alto * 3.4, objectFit: "contain", background: "#fff", borderRadius: alto / 6, padding: alto / 12, boxSizing: "border-box", display: "block", ...style }} />
  return <div style={{ width: alto, height: alto, background: C.accent, borderRadius: alto / 4.3, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: alto * .4, color: C.bg, ...style }}>{iniciales(empresa?.nombre)}</div>
}
