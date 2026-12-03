import { useNavigate } from 'react-router-dom'
import { IconCalendarRepeat, IconNavigation } from '@tabler/icons-react'
import { Boton, MensajeError } from '../../../compartido/ui'
import { mensajeDeError } from '../../../compartido/utilidades'
import type { CitaDonante } from '../apiPortal'
import { useCancelarCita } from '../consultas'
import { enlaceRuta } from '../logica'

// Módulo 2: Donantes (Maya)
// Botones de la próxima cita: Ver ruta, Reprogramar y (opcional) Cancelar.
//  - Ver ruta: abre Google Maps con el lugar de la cita.
//  - Reprogramar: no hay ruta para mover una cita, así que se cancela (PATCH /donante/citas/{id}/cancelar)
//    y se lleva al donante a elegir un horario nuevo en Solicitudes o Campañas.

function AccionesCita({ cita, conCancelar = false }: { cita: CitaDonante; conCancelar?: boolean }) {
  const navegar = useNavigate()
  const cancelar = useCancelarCita()

  function reprogramar() {
    if (!confirm('Para reprogramar se cancela esta cita y eliges un nuevo horario. ¿Continuar?')) return
    cancelar.mutate(cita.id, {
      onSuccess: () => navegar(cita.campana ? '/donante/campanas' : '/donante/solicitudes'),
    })
  }

  function cancelarCita() {
    if (!confirm('¿Seguro que quieres cancelar esta cita?')) return
    cancelar.mutate(cita.id)
  }

  return (
    <>
      <div className={`mt-3 grid gap-2.5 ${conCancelar ? 'grid-cols-3' : 'grid-cols-2'}`}>
        <a href={enlaceRuta(cita)} target="_blank" rel="noreferrer">
          <Boton className="w-full">
            <IconNavigation size={16} />
            Ver ruta
          </Boton>
        </a>
        <Boton onClick={reprogramar} disabled={cancelar.isPending}>
          <IconCalendarRepeat size={16} />
          Reprogramar
        </Boton>
        {conCancelar && (
          <Boton variante="borde" className="text-marca" onClick={cancelarCita} disabled={cancelar.isPending}>
            Cancelar
          </Boton>
        )}
      </div>
      {cancelar.isError && (
        <div className="mt-3">
          <MensajeError>{mensajeDeError(cancelar.error)}</MensajeError>
        </div>
      )}
    </>
  )
}

export default AccionesCita
