// Traduce los errores de la base a algo entendible.
export function textoError(error) {
  const m = error?.message || ""
  if (/schema cache|does not exist/i.test(m)) return "Falta correr la actualización de la base en Supabase (archivos .sql de la carpeta supabase)."
  if (error?.code === "42501" || error?.code === "PGRST116") return "Tu usuario no tiene permiso para hacer esto."
  if (error?.code === "23505") return /nro_unico/.test(m) ? "Ese número de orden ya existe. Volvé a intentar." : "Ese dato ya está cargado."
  if (["22P02", "22007", "22008", "23502", "23514", "22001"].includes(error?.code)) return `Hay un dato que falta o está mal escrito${/column "(\w+)"/.exec(m) ? ` (${/column "(\w+)"/.exec(m)[1]})` : ""}. Revisá lo cargado. Detalle: ${m}`
  if (error?.status === 401 || /jwt/i.test(m)) return "Se venció tu sesión. Abrí el panel en otra pestaña, ingresá de nuevo y volvé a tocar el botón."
  if (/fetch|network/i.test(m)) return "No se guardó ni actualizó: revisá la conexión a internet."
  if (/Falta confirmar si se usó/.test(m)) return `${m}. Abrí la orden con «Intervenir» o en Mis tareas y tocá «Lo usé» o «Lo devuelvo».`
  if (error?.code === "P0001") return m // mensaje escrito por nosotros en la base
  return `No se pudo completar: ${m || "error desconocido"}`
}
