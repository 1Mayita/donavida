import clienteApi from '../../api/cliente'
import type { Indicadores } from '../administrador/api'

// Portal del hospital: tipos de datos y llamadas que usa el Resumen.
// Los integrantes del rol hospital pueden agregar aquí las demás llamadas.

interface PerfilHospital {
  id: number
  latitud: string
  longitud: string
  whatsapp: string | null
}

export const prioridadesSolicitud = { baja: 'Baja', media: 'Media', alta: 'Alta', critica: 'Crítica' } as const

export type Prioridad = keyof typeof prioridadesSolicitud

export interface SolicitudHospital {
  id: number
  unidades_requeridas: number
  unidades_confirmadas: number
  prioridad: Prioridad
  motivo: string | null
  fecha_limite: string
  estado: 'abierta' | 'cubierta' | 'cerrada' | 'cancelada'
  created_at: string
  tipo_sangre: { id: number; codigo: string }
}

export interface DatosSolicitudHospital {
  tipo_sangre_id: number
  unidades_requeridas: number
  prioridad: Prioridad
  motivo: string | null
  fecha_limite: string
}

export interface DonanteCompatibleHospital {
  id: number
  tipo_sangre: string
  latitud: number | null
  longitud: number | null
  distancia_km: number | null
}

export interface EmparejamientoHospital {
  hospital: { id: number; latitud: number; longitud: number }
  donantes: DonanteCompatibleHospital[]
}

export interface CitaHospital {
  id: number
  fecha_hora: string
  estado: 'pendiente' | 'confirmada' | 'asistio' | 'no_asistio' | 'cancelada'
  donante: { apellidos: string; usuario: { nombre: string }; tipo_sangre: { codigo: string } }
  solicitud: { id: number; motivo: string | null; tipo_sangre: { codigo: string } } | null
  campana: { id: number; nombre: string } | null
  donacion: { fecha_donacion: string; volumen_ml: number; estado: 'valida' | 'anulada' } | null
}

export async function obtenerPerfilHospital(): Promise<PerfilHospital> {
  const respuesta = await clienteApi.get<{ perfil: PerfilHospital }>('/hospital/perfil')
  return respuesta.data.perfil
}

export async function obtenerIndicadoresHospital(): Promise<Indicadores> {
  const respuesta = await clienteApi.get<{ indicadores: Indicadores }>('/hospital/indicadores')
  return respuesta.data.indicadores
}

export async function obtenerSolicitudesHospital(): Promise<SolicitudHospital[]> {
  const respuesta = await clienteApi.get<{ solicitudes: SolicitudHospital[] }>('/hospital/solicitudes')
  return respuesta.data.solicitudes
}

export async function publicarSolicitudHospital(datos: DatosSolicitudHospital): Promise<number> {
  const respuesta = await clienteApi.post<{ notificaciones_creadas: number }>('/hospital/solicitudes', datos)
  return respuesta.data.notificaciones_creadas
}

export async function actualizarSolicitudHospital(id: number, datos: Partial<DatosSolicitudHospital>): Promise<void> {
  await clienteApi.put(`/hospital/solicitudes/${id}`, datos)
}

export async function cancelarSolicitudHospital(id: number): Promise<void> {
  await clienteApi.delete(`/hospital/solicitudes/${id}`)
}

export async function obtenerDonantesCompatiblesHospital(id: number, signal?: AbortSignal): Promise<EmparejamientoHospital> {
  const respuesta = await clienteApi.get<EmparejamientoHospital>(`/hospital/solicitudes/${id}/donantes-compatibles`, { signal })
  return respuesta.data
}

export async function obtenerCitasHospital(): Promise<CitaHospital[]> {
  const respuesta = await clienteApi.get<{ citas: CitaHospital[] }>('/hospital/citas')
  return respuesta.data.citas
}
