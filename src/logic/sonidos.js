// Cada nivel suena distinto. Los tonos se generan en el momento: [nota en Hz, desde, duración]
export const NIVELES_AVISO = {
  urgente: { icono: "🚨", nombre: "Servicio rápido y guardia", color: "#ff6b35", peso: 3 },
  compra: { icono: "🛒", nombre: "Compras", color: "#ffb347", peso: 2 },
  tarea: { icono: "🔔", nombre: "Tareas", color: "#00e5b4", peso: 1 },
  info: { icono: "💬", nombre: "Novedades de menos atención", color: "#7fb0ff", peso: 0 },
}
export const TONOS = {
  urgente: { onda: "square", volumen: .5, veces: 3, cada: 2.2, notas: [[880, 0, .18], [1175, .2, .18], [880, .4, .18], [1175, .6, .18], [880, .8, .18], [1175, 1, .3]] },
  compra: { onda: "triangle", volumen: .8, veces: 2, cada: 1.1, notas: [[660, 0, .14], [660, .18, .14], [990, .36, .35]] },
  tarea: { onda: "sine", volumen: .7, veces: 1, cada: 1, notas: [[784, 0, .2], [1047, .2, .4]] },
  info: { onda: "sine", volumen: .3, veces: 1, cada: 1, notas: [[587, 0, .18]] },
}
export const masImportante = avisos => [...avisos].sort((a, b) => (NIVELES_AVISO[b.nivel]?.peso ?? 0) - (NIVELES_AVISO[a.nivel]?.peso ?? 0))[0]
let ctx
// El navegador deja sonar recién después del primer toque en la página
export function prepararSonido() { try { ctx ||= new AudioContext(); if (ctx.state === "suspended") ctx.resume() } catch { /* sin audio */ } }
let sonando = []
export const callar = () => { sonando.forEach(o => { try { o.stop() } catch { /* ya terminó */ } }); sonando = [] }
export function sonar(nivel) {
  prepararSonido()
  if (!ctx || ctx.state !== "running") return false
  const t = TONOS[nivel] || TONOS.info, ya = ctx.currentTime + .02
  callar()
  for (let v = 0; v < t.veces; v++) for (const [hz, desde, dura] of t.notas) {
    const o = ctx.createOscillator(), g = ctx.createGain(), i = ya + v * t.cada + desde
    o.type = t.onda; o.frequency.value = hz; o.connect(g).connect(ctx.destination)
    g.gain.setValueAtTime(0, i); g.gain.linearRampToValueAtTime(t.volumen, i + .015); g.gain.setValueAtTime(t.volumen, i + dura * .6); g.gain.exponentialRampToValueAtTime(.001, i + dura)
    o.start(i); o.stop(i + dura + .02); sonando.push(o)
  }
  return true
}
