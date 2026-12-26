// Traduce los errores de la base a algo entendible.
export function textoError(error) {
  const m = error?.message || ""
  if (/schema cache|does not exist/i.test(m)) return "Falta correr la actualización de la base en Supabase (archivos .sql de la carpeta supabase)."
  if (error?.code === "42501" || error?.code === "PGRST116") return "Tu usuario no tiene permiso para hacer esto."
  if (error?.code === "23505") return "Ese número de orden ya existe."
  if (/fetch|network/i.test(m)) return "No se guardó ni actualizó: revisá la conexión a internet."
  if (error?.code === "P0001") return m // mensaje escrito por nosotros en la base
  return `No se pudo completar: ${m || "error desconocido"}`
}
