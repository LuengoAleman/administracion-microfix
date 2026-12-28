import { useEffect, useState } from "react"
import { SIN_MODELO } from "../../logic/compras.js"
import { CARA } from "../../logic/marcas.js"
import { fotosTurno } from "../../services/turnosService.js"
import { C, ghostButtonStyle } from "../../styles/theme.js"
import { BuscadorModelo } from "../equipo/BuscadorModelo.jsx"
import { Reconocer } from "../equipo/Reconocer.jsx"

// Fotos que mandó el cliente. Si no sabía el modelo, recepción lo elige acá.
export function FotosTurno({ t, reps, onModelo, toast }) {
  const [fotos, setFotos] = useState([])
  const [dorso, setDorso] = useState(null)
  const falta = t.modelo === SIN_MODELO
  useEffect(() => { if (t.fotos?.length) fotosTurno(t).then(({ data, error }) => error ? toast("No se pudieron abrir las fotos", "err") : setFotos(data)) }, [t.id])
  const buscar = () => fetch(fotos.find(f => f.cara === "dorso").url).then(r => r.blob()).then(setDorso).catch(() => toast("No se pudo leer la foto", "err"))
  return <div style={{ flexBasis: "100%" }}>
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>{fotos.map(f => <a key={f.cara} href={f.url} target="_blank" rel="noreferrer" style={{ color: "var(--c-sub,#a3a9bf)", fontSize: 12, textAlign: "center", textDecoration: "none" }}><img src={f.url} alt={`${CARA[f.cara]} enviado por el cliente`} style={{ display: "block", height: 170, borderRadius: 8, border: `1px solid ${C.border}` }} />{CARA[f.cara]}</a>)}</div>
    {falta && <div style={{ marginTop: 10, maxWidth: 520 }}><b>El cliente no sabe el modelo. ¿Cuál es?</b>
      {fotos.some(f => f.cara === "dorso") && !dorso && <div style={{ margin: "8px 0" }}><button type="button" style={ghostButtonStyle} onClick={buscar}>🔎 Buscar parecidos con la foto</button></div>}
      {dorso && <Reconocer foto={dorso} reps={reps} onElegir={onModelo} />}
      <div style={{ marginTop: 8 }}><BuscadorModelo onElegir={onModelo} /></div></div>}
  </div>
}
