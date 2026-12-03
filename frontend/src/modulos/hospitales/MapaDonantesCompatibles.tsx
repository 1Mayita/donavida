import { useEffect, useMemo } from 'react'
import { divIcon, type LatLngTuple } from 'leaflet'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import type { DonanteCompatibleHospital, EmparejamientoHospital } from './api'

const iconoHospital = divIcon({ className: 'rounded-md border-2 border-white bg-marca shadow-md', iconSize: [20, 20] })
const iconoDonante = divIcon({ className: 'rounded-full border-2 border-white bg-exito shadow-md', iconSize: [16, 16] })

interface MarcadorDonante {
  id: number
  posicion: LatLngTuple
  grupo: string
}

function AjustarVista({ centro, marcadores }: { centro: LatLngTuple; marcadores: MarcadorDonante[] }) {
  const mapa = useMap()

  useEffect(() => {
    if (marcadores.length === 0) {
      mapa.setView(centro, 13, { animate: false })
      return
    }

    mapa.fitBounds([centro, ...marcadores.map(({ posicion }) => posicion)], { padding: [24, 24], maxZoom: 15, animate: false })
  }, [mapa, centro, marcadores])

  return null
}

function MapaDonantesCompatibles({ hospital, nombreHospital, donantes }: {
  hospital: EmparejamientoHospital['hospital']
  nombreHospital: string
  donantes: DonanteCompatibleHospital[]
}) {
  const { latitud, longitud } = hospital
  const centro = useMemo<LatLngTuple>(() => [latitud, longitud], [latitud, longitud])
  const marcadores = useMemo(() => donantes.flatMap<MarcadorDonante>((donante) => {
    if (donante.latitud === null || donante.longitud === null) return []

    return [{ id: donante.id, posicion: [donante.latitud, donante.longitud], grupo: donante.tipo_sangre.replace('-', '−') }]
  }), [donantes])

  return (
    <>
      <div className="relative isolate h-80 overflow-hidden rounded-xl border border-borde">
        <MapContainer center={centro} zoom={13} zoomAnimation={false} scrollWheelZoom={false} className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
          />
          <AjustarVista centro={centro} marcadores={marcadores} />
          <Marker position={centro} icon={iconoHospital} title={nombreHospital}>
            <Popup>{nombreHospital}</Popup>
          </Marker>
          {marcadores.map(({ id, posicion, grupo }) => (
            <Marker key={id} position={posicion} icon={iconoDonante} title={`Donante compatible · ${grupo}`}>
              <Popup>Donante compatible · {grupo}</Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-texto-suave">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-marca" /> Hospital</span>
        {marcadores.length > 0 && (
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-exito" /> Donante compatible</span>
        )}
      </div>
    </>
  )
}

export default MapaDonantesCompatibles
