import { AREA } from "../../config/areas.js"
import { C, cardStyle, ghostButtonStyle } from "../../styles/theme.js"
import { useCatalogos } from "../common/Catalogos.jsx"
// Lo que el equipo fue agregando. El gerente saca lo repetido o mal escrito
export function ListasPropias() {
  const { tipos, modelos, quitarTipo, quitarModelo } = useCatalogos()
  if (!tipos.length && !modelos.length) return null
  const fila = (x, texto, quitar) => <span key={x.id} style={{ border: `1px solid ${C.border}`, borderRadius: 8, padding: "5px 6px 5px 12px", display: "inline-flex", gap: 8, alignItems: "center" }}>{texto}<button aria-label={`Quitar ${texto}`} onClick={() => { if (confirm(`¿Quitar «${texto}» de la lista? Las órdenes ya cargadas no cambian.`)) quitar(x.id) }} style={{ ...ghostButtonStyle, padding: "2px 8px" }}>✕</button></span>
  const grupo = { display: "flex", gap: 8, flexWrap: "wrap", margin: "8px 0 14px" }
  return <div style={{ ...cardStyle, marginBottom: 20 }}><b>Agregados por tu equipo</b>
    {tipos.length > 0 && <><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", marginTop: 10 }}>Tipos de reparación</div><div style={grupo}>{tipos.map(t => fila(t, `${t.nombre} (${AREA[t.area]?.label})`, quitarTipo))}</div></>}
    {modelos.length > 0 && <><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>Modelos</div><div style={grupo}>{modelos.map(m => fila(m, `${m.marca} ${m.modelo}`, quitarModelo))}</div></>}
  </div>
}
