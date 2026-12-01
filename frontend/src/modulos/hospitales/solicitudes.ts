import type { SolicitudHospital } from './api'

export function claveSolicitudesHospital(usuarioId?: number) {
  return ['hospital', 'solicitudes', usuarioId] as const
}

export function solicitudVigente(solicitud: SolicitudHospital, consultadaEn: number): boolean {
  return solicitud.estado === 'abierta' && Date.parse(solicitud.fecha_limite) > consultadaEn
}
