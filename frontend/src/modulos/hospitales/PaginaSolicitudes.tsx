import { useState } from 'react'
import { IconActivity, IconAlertTriangle, IconArrowRight, IconCircleCheck, IconDroplet, IconMapPin } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { Cuadro, Detalle, Fila, Progreso } from '../../compartido/maqueta'
import { Boton, Cargando, Cifra, Etiqueta, Filtros, MensajeError, Tarjeta, Vacio, Ventana } from '../../compartido/ui'
import { fechaHora, mensajeDeError } from '../../compartido/utilidades'
import { useSesion } from '../autenticacion/ContextoSesion'
import { obtenerSolicitudesHospital, type SolicitudHospital } from './api'

type Filtro = 'todas' | 'urgentes' | 'completadas'

const estados = {
  urgente: { texto: 'Urgente', tono: 'urgente' },
  normal: { texto: 'Normal', tono: 'neutro' },
  cubierta: { texto: 'Completada', tono: 'exito' },
  cerrada: { texto: 'Cerrada', tono: 'neutro' },
  cancelada: { texto: 'Cancelada', tono: 'neutro' },
  vencida: { texto: 'Vencida', tono: 'aviso' },
} as const

const prioridades = { baja: 'Baja', media: 'Media', alta: 'Alta', critica: 'Crítica' }

function estadoVisible(solicitud: SolicitudHospital, fechaConsulta: number): keyof typeof estados {
  if (solicitud.estado !== 'abierta') return solicitud.estado
  if (Date.parse(solicitud.fecha_limite) <= fechaConsulta) return 'vencida'
  return solicitud.prioridad === 'alta' || solicitud.prioridad === 'critica' ? 'urgente' : 'normal'
}

function PaginaSolicitudes() {
  const { usuario } = useSesion()
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [detalleId, setDetalleId] = useState<number | null>(null)
  const consulta = useQuery({
    queryKey: ['hospital', 'solicitudes', usuario?.id],
    queryFn: obtenerSolicitudesHospital,
  })

  if (consulta.isPending) return <Cargando texto="Cargando solicitudes..." />
  if (consulta.isError) return <MensajeError>{mensajeDeError(consulta.error)}</MensajeError>

  const filas = consulta.data.map((solicitud) => ({ solicitud, estado: estadoVisible(solicitud, consulta.dataUpdatedAt) }))
  const activas = filas.filter(({ estado }) => estado === 'urgente' || estado === 'normal')
  const urgentes = activas.filter(({ estado }) => estado === 'urgente')
  const completadas = filas.filter(({ estado }) => estado === 'cubierta')
  const unidadesPedidas = activas.reduce((total, { solicitud }) => total + solicitud.unidades_requeridas, 0)
  const visibles = { todas: filas, urgentes, completadas }[filtro]
  const detalle = consulta.data.find((solicitud) => solicitud.id === detalleId)
  const nombreHospital = usuario?.hospital?.razon_social

  return (
    <div className="space-y-[18px]">
      <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 xl:grid-cols-4">
        <Cifra titulo="Activas" valor={activas.length} detalle="En curso" icono={IconDroplet} />
        <Cifra titulo="Urgentes" valor={urgentes.length} detalle="Prioridad alta o crítica" icono={IconAlertTriangle} />
        <Cifra titulo="Unidades pedidas" valor={unidadesPedidas} detalle="En solicitudes activas" icono={IconActivity} color="#2563EB" />
        <Cifra titulo="Completadas" valor={completadas.length} detalle="Solicitudes cubiertas" icono={IconCircleCheck} color="#16A34A" />
      </div>

      <Tarjeta
        titulo="Solicitudes en curso"
        icono={IconDroplet}
        extra={
          <Filtros
            opciones={[
              ['todas', 'Todas'],
              ['urgentes', 'Urgentes'],
              ['completadas', 'Completadas'],
            ]}
            valor={filtro}
            alCambiar={setFiltro}
          />
        }
      >
        {visibles.length === 0 && (
          <Vacio icono={IconDroplet} titulo={filtro === 'todas' ? 'Aún no hay solicitudes' : 'No hay solicitudes para este filtro'} />
        )}

        {visibles.map(({ solicitud, estado }) => (
          <Fila key={solicitud.id}>
            <Cuadro tono={estado === 'urgente' ? 'solido' : 'suave'} redondo>
              {solicitud.tipo_sangre.codigo.replace('-', '−')}
            </Cuadro>
            <div className="min-w-0 flex-1">
              <b className="block truncate">{solicitud.motivo ?? 'Solicitud de sangre'}</b>
              <Detalle icono={IconMapPin}>
                {nombreHospital && `${nombreHospital} · `}
                {solicitud.unidades_requeridas} {solicitud.unidades_requeridas === 1 ? 'unidad' : 'unidades'}
              </Detalle>
            </div>
            <div className="text-right text-xs text-texto-suave">
              {solicitud.unidades_confirmadas} de {solicitud.unidades_requeridas} unidades
              <br />
              <Progreso porcentaje={(solicitud.unidades_confirmadas / Math.max(1, solicitud.unidades_requeridas)) * 100} />
            </div>
            <Etiqueta tono={estados[estado].tono}>{estados[estado].texto}</Etiqueta>
            <Boton variante="borde" pequeno onClick={() => setDetalleId(solicitud.id)}>
              Ver detalle <IconArrowRight size={14} />
            </Boton>
          </Fila>
        ))}
      </Tarjeta>

      {detalle && (
        <Ventana titulo="Detalle de solicitud" alCerrar={() => setDetalleId(null)}>
          <p className="mb-4 whitespace-pre-wrap wrap-anywhere">{detalle.motivo ?? 'Solicitud de sangre'}</p>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-texto-suave">Tipo de sangre</dt>
              <dd className="font-semibold">{detalle.tipo_sangre.codigo.replace('-', '−')}</dd>
            </div>
            <div>
              <dt className="text-texto-suave">Prioridad</dt>
              <dd className="font-semibold">{prioridades[detalle.prioridad]}</dd>
            </div>
            <div>
              <dt className="text-texto-suave">Fecha límite</dt>
              <dd className="font-semibold">{fechaHora(detalle.fecha_limite)}</dd>
            </div>
            <div>
              <dt className="text-texto-suave">Unidades confirmadas</dt>
              <dd className="font-semibold">{detalle.unidades_confirmadas} de {detalle.unidades_requeridas}</dd>
            </div>
          </dl>
        </Ventana>
      )}
    </div>
  )
}

export default PaginaSolicitudes
