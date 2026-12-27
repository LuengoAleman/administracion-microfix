import { createClient } from '@supabase/supabase-js'
import { TALLER } from './config/taller.js'
const URL = import.meta.env.VITE_SUPABASE_URL
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
// Se lee antes de crear el cliente, porque Supabase limpia el enlace apenas arranca
const enlace = new URLSearchParams(window.location.hash.slice(1))
export const llegaPorCorreo = ['recovery', 'invite'].includes(enlace.get('type'))
export const enlaceVencido = enlace.has('error')
export const supabase = createClient(URL, KEY, TALLER ? { global: { headers: { "X-Client-Info": `taller/${TALLER}` } } } : {})
