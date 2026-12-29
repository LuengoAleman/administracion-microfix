import { useEffect, useState } from "react"
export const CELULAR = "(max-width: 760px)", ALTO_BARRA = 62
export const esCelular = () => !!globalThis.matchMedia?.(CELULAR).matches
export function useCelular() {
  const [si, setSi] = useState(esCelular)
  useEffect(() => { const m = window.matchMedia(CELULAR), f = () => setSi(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f) }, [])
  return si
}
