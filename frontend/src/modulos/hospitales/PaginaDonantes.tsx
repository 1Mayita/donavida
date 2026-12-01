import { useState } from 'react'
import { IconMap2, IconUsers } from '@tabler/icons-react'
import { skipToken, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { GrupoTabla, Iniciales, RadarDonantes } from '../../compartido/maqueta'
import { Cargando, Etiqueta, Filtros, MensajeError, Selector, Tabla, Tarjeta, Vacio } from '../../compartido/ui'
import { fechaHora, mensajeDeError } from '../../compartido/utilidades'
import { useSesion } from '../autenticacion/ContextoSesion'
import { obtenerDonantesCompatiblesHospital, obtenerSolicitudesHospital } from './api'
import { puntosRadarHospital } from './radar'
import { claveSolicitudesHospital, solicitudVigente } from './solicitudes'

type Distancia = '5' | '10' | 'todos'
const formatoDistancia = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 3 })

function PaginaDonantes() {
  const { usuario } = useSesion()
  const [parametros, setParametros] = useSearchParams()
  const [distancia, setDistancia] = useState<Distancia>('5')
  const solicitudes = useQuery({
    queryKey: claveSolicitudesHospital(usuario?.id),
    queryFn: obtenerSolicitudesHospital,
  })
  const activas = (solicitudes.data ?? []).filter((solicitud) => solicitudVigente(solicitud, solicitudes.dataUpdatedAt))
  const elegida = parametros.get('solicitud')
  const solicitud = elegida === null ? activas[0] : activas.find((activa) => String(activa.id) === elegida)
  const solicitudId = solicitud?.id
  const coincidencias = useQuery({
    queryKey: ['hospital', 'donantes-compatibles', usuario?.id, solicitudId, solicitud?.tipo_sangre.id],
    queryFn: solicitudId === undefined ? skipToken : ({ signal }) => obtenerDonantesCompatiblesHospital(solicitudId, signal),
  })

  if (solicitudes.isPending) return <Cargando texto="Cargando solicitudes..." />
  if (solicitudes.isError) return <MensajeError>{mensajeDeError(solicitudes.error)}</MensajeError>

  const donantes = coincidencias.data?.donantes ?? []
  const visibles = distancia === 'todos'
    ? donantes
    : donantes.filter((donante) => donante.distancia_km !== null && donante.distancia_km <= Number(distancia))
  const puntos = coincidencias.isSuccess ? puntosRadarHospital(coincidencias.data.hospital, visibles) : []
  const grupo = solicitud?.tipo_sangre.codigo.replace('-', '−')

  function elegirSolicitud(id: string) {
    setParametros((actuales) => {
      const siguientes = new URLSearchParams(actuales)
      if (id) siguientes.set('solicitud', id)
      else siguientes.delete('solicitud')
      return siguientes
    })
  }

  return (
    <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-[1.6fr_1fr]">
      <Tarjeta
        titulo={grupo ? `Donantes compatibles · solicitud ${grupo}` : 'Donantes compatibles'}
        subtitulo="Ordenados por cercanía"
        icono={IconUsers}
        extra={
          <Filtros
            opciones={[
              ['5', '≤ 5 km'],
              ['10', '≤ 10 km'],
              ['todos', 'Todos'],
            ]}
            valor={distancia}
            alCambiar={setDistancia}
          />
        }
      >
        {activas.length > 0 && (
          <div className="mb-4">
            <Selector etiqueta="Solicitud" value={solicitudId ?? ''} onChange={(evento) => elegirSolicitud(evento.target.value)}>
              <option value="" disabled>Elige una solicitud activa</option>
              {activas.map((activa) => (
                <option key={activa.id} value={activa.id}>
                  {activa.tipo_sangre.codigo.replace('-', '−')} · {activa.motivo?.slice(0, 80) || fechaHora(activa.fecha_limite)}
                </option>
              ))}
            </Selector>
          </div>
        )}
        {!solicitud && <Vacio icono={IconUsers} titulo={activas.length ? 'Elige una solicitud activa' : 'No hay solicitudes activas'} />}
        {solicitud && coincidencias.isPending && <Cargando texto="Buscando donantes compatibles..." />}
        {coincidencias.isError && <MensajeError>{mensajeDeError(coincidencias.error)}</MensajeError>}
        {coincidencias.isSuccess && visibles.length === 0 && (
          <Vacio icono={IconUsers} titulo={donantes.length ? 'No hay donantes en este radio' : 'No hay donantes compatibles'} />
        )}
        {coincidencias.isSuccess && visibles.length > 0 && (
          <Tabla columnas={['Donante', 'Grupo', 'Distancia', 'Última donación', 'Estado', 'Acción']}>
            {visibles.map((donante) => (
              <tr key={donante.id}>
                <td>
                  <div className="flex items-center gap-2.5">
                    <Iniciales nombre="Donante" />
                    <b>Donante compatible</b>
                  </div>
                </td>
                <td><GrupoTabla codigo={donante.tipo_sangre} /></td>
                <td>{donante.distancia_km === null ? 'Sin ubicación' : `${formatoDistancia.format(donante.distancia_km)} km`}</td>
                <td>—</td>
                <td><Etiqueta tono="exito">Apto</Etiqueta></td>
                <td>—</td>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>

      <Tarjeta titulo="Mapa" subtitulo="Hasta 10 km del hospital" icono={IconMap2}>
        <RadarDonantes puntos={puntos} mostrarOrientacion />
      </Tarjeta>
    </div>
  )
}

export default PaginaDonantes
