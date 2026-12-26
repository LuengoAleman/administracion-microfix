import { useEffect, useMemo } from "react"
import { CARA } from "../../logic/marcas.js"
import { C } from "../../styles/theme.js"
import { MarcarFoto } from "./MarcarFoto.jsx"
import { SacarFoto } from "./SacarFoto.jsx"

// Un lado del equipo: se saca la foto y se marcan los daños. valor = { blob, marcas }
export function FotoConMarcas({ cara, valor, onCambio, toast }) {
  const url = useMemo(() => valor && URL.createObjectURL(valor.blob), [valor?.blob])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  return <section aria-label={CARA[cara]} style={{ border: `1px ${valor ? "solid" : "dashed"} ${valor ? C.accent : C.border}`, borderRadius: 12, padding: 12, minWidth: 0 }}>
    <div style={{ fontWeight: 800, marginBottom: 8 }}>{cara === "frente" ? "📱" : "🔙"} {CARA[cara]}</div>
    {valor && <div style={{ marginBottom: 10 }}><MarcarFoto src={url} alt={`Foto de ${CARA[cara].toLowerCase()}`} marcas={valor.marcas} onCambio={marcas => onCambio({ ...valor, marcas })} /></div>}
    <SacarFoto onFoto={blob => { if (!valor?.marcas.length || confirm("Se borran las marcas de esta foto. ¿Sacar otra?")) onCambio({ blob, marcas: [] }) }} texto={valor ? "Repetir foto" : `Foto de ${CARA[cara].toLowerCase()}`} toast={toast} />
  </section>
}
