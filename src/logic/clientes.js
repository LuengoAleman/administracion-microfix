const digitos = t => String(t || "").replace(/\D/g, "")
const tel = t => digitos(t).slice(-10)
const nombre = t => String(t || "").trim().toLowerCase()
// Mismo DNI = misma persona. Sin DNI, tienen que coincidir nombre y teléfono.
export function buscarCliente(form, clients) {
  const dni = digitos(form.cliente_dni)
  const porDni = dni && clients.find(c => digitos(c.dni) === dni)
  if (porDni) return porDni
  const iguales = clients.filter(c => nombre(c.nombre) === nombre(form.cliente_nombre) && !(dni && digitos(c.dni)))
  const t = tel(form.cliente_tel)
  return iguales.find(c => t && tel(c.telefono) === t)
    || iguales.find(c => c.id === form.cliente_id && (!t || !tel(c.telefono)))
    || (iguales.length === 1 && (!t || !tel(iguales[0].telefono)) ? iguales[0] : null)
}
