import { useEffect, useRef, useState } from "react"
import { C, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { achicar } from "../../utils/imagen.js"

const CLAVE = "microfix-camara"
const leer = () => { try { return localStorage.getItem(CLAVE) || "" } catch { return "" } }
const anotar = v => { try { localStorage.setItem(CLAVE, v) } catch { /* sin almacenamiento */ } }

// Cámara web fija del mostrador, o la cámara del celular
export function SacarFoto({ onFoto, texto = "Sacar foto", toast }) {
  const [abierta, setAbierta] = useState(false)
  const [camaras, setCamaras] = useState([])
  const [cual, setCual] = useState(leer())
  const video = useRef(null)
  const archivo = useRef(null)
  useEffect(() => {
    if (!abierta) return
    let flujo, vivo = true
    navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 }, ...(cual ? { deviceId: { ideal: cual } } : { facingMode: "environment" }) } })
      .then(async f => {
        if (!vivo) return f.getTracks().forEach(t => t.stop())
        flujo = f; video.current.srcObject = f
        setCamaras((await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "videoinput"))
      })
      .catch(() => { if (vivo) { toast("No se pudo usar la cámara. Revisá el permiso del navegador.", "err"); setAbierta(false) } })
    return () => { vivo = false; flujo?.getTracks().forEach(t => t.stop()) }
  }, [abierta, cual])
  const tomar = async origen => { try { onFoto(await achicar(origen)); setAbierta(false) } catch { toast("No se pudo leer la foto", "err") } }
  const celular = /Android|iPhone|iPad/i.test(navigator.userAgent)
  return <div>
    <input ref={archivo} type="file" accept="image/*" capture={celular ? "environment" : undefined} hidden aria-label="Archivo de foto" onChange={e => { const f = e.target.files[0]; e.target.value = ""; if (f) tomar(f) }} />
    {!abierta && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <button type="button" style={primaryButtonStyle} onClick={() => celular || !navigator.mediaDevices ? archivo.current.click() : setAbierta(true)}>📷 {texto}</button>
      {!celular && <button type="button" style={ghostButtonStyle} onClick={() => archivo.current.click()}>Subir archivo</button>}
    </div>}
    {abierta && <div style={{ border: `1px solid ${C.accent}`, borderRadius: 10, padding: 10 }}>
      <video ref={video} autoPlay playsInline muted style={{ width: "100%", maxHeight: 380, background: "#000", borderRadius: 8 }} />
      <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
        <button type="button" style={primaryButtonStyle} onClick={() => tomar(video.current)}>Capturar</button>
        <button type="button" style={ghostButtonStyle} onClick={() => setAbierta(false)}>Cancelar</button>
        {camaras.length > 1 && <select aria-label="Cámara" value={cual} onChange={e => { setCual(e.target.value); anotar(e.target.value) }} style={{ ...inputStyle, width: "auto", flex: 1 }}>{camaras.map((c, i) => <option key={c.deviceId} value={c.deviceId}>{c.label || `Cámara ${i + 1}`}</option>)}</select>}
      </div>
    </div>}
  </div>
}
