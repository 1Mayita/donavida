import { useEffect, useState } from 'react'
import { Circle, MapContainer, Marker, TileLayer, Tooltip, useMap } from 'react-leaflet'
import L from 'leaflet'
import { IconBuildingHospital, IconHeartHandshake, IconRadar } from '@tabler/icons-react'
import { Cuadro } from '../../../compartido/maqueta'
import { Boton, Etiqueta, GrupoSangre, Tarjeta } from '../../../compartido/ui'
import type { PerfilDonante } from '../api'
import type { HospitalResumido, SolicitudParaDonante } from '../apiPortal'
import { distanciaKm, esUrgente, ordenarPorPrioridad, unidadesQueFaltan } from '../logica'

// Módulo 2: Donantes (Maya)
// Radar de hospitales: mapa real con el donante en el centro, anillos de distancia,
// un barrido animado y los hospitales que necesitan su sangre (GET /donante/solicitudes).
// Al tocar un hospital (en el mapa o en la lista) se resalta y se puede aceptar su solicitud.

const CENTRO_COCHABAMBA: [number, number] = [-17.3935, -66.157]
const KM_POR_GRADO = 111.32
const LIMITE_KM = 50 // más lejos que esto no se dibuja

interface HospitalEnRadar {
  hospital: HospitalResumido
  posicion: [number, number]
  km: number
  solicitudes: SolicitudParaDonante[] // la más importante primero
  urgente: boolean
}

// Rectángulo que contiene un círculo de "radio" km alrededor del centro (para encuadrar el mapa)
function limites([lat, lng]: [number, number], radioKm: number): [[number, number], [number, number]] {
  const dLat = radioKm / KM_POR_GRADO
  const dLng = radioKm / (KM_POR_GRADO * Math.cos((lat * Math.PI) / 180))
  return [
    [lat - dLat, lng - dLng],
    [lat + dLat, lng + dLng],
  ]
}

// Encuadra el mapa para que entren todos los anillos (y los hospitales).
// Se vuelve a ajustar si cambia el tamaño del mapa (por ejemplo, al achicar la ventana),
// porque Leaflet calcula el zoom con el tamaño que tenía el mapa al crearse.
function Encuadre({ centro, radioKm }: { centro: [number, number]; radioKm: number }) {
  const mapa = useMap()
  const [lat, lng] = centro

  useEffect(() => {
    const ajustar = () => {
      mapa.invalidateSize()
      mapa.fitBounds(limites([lat, lng], radioKm), { animate: false })
    }
    ajustar()
    const observador = new ResizeObserver(ajustar)
    observador.observe(mapa.getContainer())
    return () => observador.disconnect()
  }, [mapa, lat, lng, radioKm])

  return null
}

// Ícono del hospital: rojo con pulso si es urgente, verde si no; más grande si está elegido
function iconoHospital(urgente: boolean, elegido: boolean, grupos: string): L.DivIcon {
  const color = urgente ? 'bg-marca' : 'bg-exito'
  const tamano = elegido ? 'h-11 w-11 ring-4 ring-marca/30' : 'h-9 w-9'
  return L.divIcon({
    className: '',
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    html: `
      <div class="relative grid h-11 w-11 place-items-center">
        ${urgente ? `<span class="absolute h-11 w-11 animate-ping rounded-full ${color} opacity-40"></span>` : ''}
        <span class="relative grid ${tamano} place-items-center rounded-full border-[3px] border-white ${color} text-[11px] font-bold text-white shadow-lg transition-all">${grupos}</span>
      </div>`,
  })
}

// Punto del donante en el centro
const iconoDonante = L.divIcon({
  className: '',
  iconSize: [40, 40],
  iconAnchor: [20, 20],
  html: `
    <div class="relative grid h-10 w-10 place-items-center">
      <span class="absolute h-10 w-10 animate-ping rounded-full bg-info opacity-30"></span>
      <span class="relative grid h-8 w-8 place-items-center rounded-full border-[3px] border-white bg-info text-[10px] font-bold text-white shadow-lg">Tú</span>
    </div>`,
})

// Etiqueta "5 km" sobre cada anillo
const iconoAnillo = (km: number) =>
  L.divIcon({
    className: '',
    iconSize: [44, 18],
    iconAnchor: [22, 9],
    html: `<span class="grid h-[18px] place-items-center rounded-full bg-white/90 text-[10px] font-semibold text-texto-suave shadow">${km} km</span>`,
  })

function RadarHospitales({
  perfil,
  solicitudes,
  bloqueada,
  alAceptar,
}: {
  perfil: PerfilDonante
  solicitudes: SolicitudParaDonante[]
  bloqueada: boolean
  alAceptar: (solicitud: SolicitudParaDonante) => void
}) {
  const [elegido, setElegido] = useState<number | null>(null)

  const conUbicacion = perfil.latitud !== null && perfil.longitud !== null
  const centro: [number, number] = conUbicacion ? [perfil.latitud!, perfil.longitud!] : CENTRO_COCHABAMBA

  // Agrupa las solicitudes por hospital y calcula la distancia de cada hospital al donante
  const hospitales = (() => {
    const porHospital = new Map<number, HospitalEnRadar>()
    for (const solicitud of ordenarPorPrioridad(solicitudes)) {
      const { hospital } = solicitud
      if (!hospital.latitud || !hospital.longitud) continue
      const posicion: [number, number] = [Number(hospital.latitud), Number(hospital.longitud)]
      const existente = porHospital.get(hospital.id)
      if (existente) {
        existente.solicitudes.push(solicitud)
        existente.urgente ||= esUrgente(solicitud)
      } else {
        porHospital.set(hospital.id, {
          hospital,
          posicion,
          km: distanciaKm(centro[0], centro[1], posicion[0], posicion[1]),
          solicitudes: [solicitud],
          urgente: esUrgente(solicitud),
        })
      }
    }
    return [...porHospital.values()].filter((h) => h.km <= LIMITE_KM).sort((a, b) => Number(b.urgente) - Number(a.urgente) || a.km - b.km)
  })()

  // El mapa se encuadra para que entren la distancia máxima del donante y todos los hospitales
  const alcance = Math.max(perfil.distancia_maxima_km, ...hospitales.map((h) => h.km), 3)
  const anillos = [...new Set([2, 5, perfil.distancia_maxima_km])].filter((km) => km <= alcance).sort((a, b) => a - b)
  const urgentes = hospitales.filter((h) => h.urgente).length

  return (
    <Tarjeta
      titulo="Radar de hospitales"
      subtitulo={conUbicacion ? 'Hospitales que necesitan tu sangre cerca de ti' : 'Marca tu ubicación en Mi perfil para ver distancias reales'}
      icono={IconRadar}
      extra={
        <Etiqueta tono="exito">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute h-full w-full animate-ping rounded-full bg-exito opacity-75" />
          </span>
          En vivo
        </Etiqueta>
      }
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr]">
        {/* "isolate": las capas de Leaflet no pasan por encima de la barra superior al hacer scroll */}
        <div className="relative isolate h-[340px] overflow-hidden rounded-2xl border border-borde">
          <MapContainer
            key={`${centro[0]},${centro[1]},${alcance}`}
            center={centro}
            zoom={12}
            zoomSnap={0.25}
            dragging={false}
            scrollWheelZoom="center"
            doubleClickZoom="center"
            touchZoom="center"
            className="h-full w-full"
          >
            <Encuadre centro={centro} radioKm={alcance * 1.08} />
            {/* Mapa de OpenStreetMap (gratis, sin clave) con colores suavizados para que resalte el radar */}
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              className="[filter:grayscale(0.85)_brightness(1.06)_contrast(0.9)]"
            />

            {anillos.map((km, i) => (
              <Circle
                key={km}
                center={centro}
                radius={km * 1000}
                interactive={false}
                pathOptions={{
                  color: '#e11d48',
                  weight: 1.2,
                  opacity: 0.45,
                  dashArray: i === anillos.length - 1 ? '6 6' : undefined,
                  fillColor: '#e11d48',
                  fillOpacity: i === 0 ? 0.06 : 0.015,
                }}
              />
            ))}
            {anillos.map((km) => (
              <Marker key={`etiqueta-${km}`} position={[centro[0] + km / KM_POR_GRADO, centro[1]]} icon={iconoAnillo(km)} interactive={false} />
            ))}

            <Marker position={centro} icon={iconoDonante} interactive={false} />

            {hospitales.map((h) => (
              <Marker
                key={h.hospital.id}
                position={h.posicion}
                icon={iconoHospital(h.urgente, elegido === h.hospital.id, [...new Set(h.solicitudes.map((s) => s.tipo_sangre.codigo))].join(' ').replaceAll('-', '−'))}
                zIndexOffset={elegido === h.hospital.id ? 1000 : h.urgente ? 500 : 0}
                eventHandlers={{ click: () => setElegido(h.hospital.id) }}
              >
                <Tooltip direction="top" offset={[0, -20]}>
                  {h.hospital.razon_social}
                </Tooltip>
              </Marker>
            ))}
          </MapContainer>

          {/* Barrido del radar: un cono de luz que gira desde el centro (el donante) */}
          <div className="pointer-events-none absolute inset-0 z-[450] grid place-items-center overflow-hidden">
            <div
              className="aspect-square h-[260%] animate-[spin_5s_linear_infinite] rounded-full"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(225,29,72,0) 0deg, rgba(225,29,72,0) 290deg, rgba(225,29,72,0.10) 330deg, rgba(225,29,72,0.30) 359deg, rgba(225,29,72,0.55) 360deg)',
              }}
            />
          </div>

          {/* Leyenda */}
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-[460] flex gap-3 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-medium text-texto-suave shadow">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-marca" /> Urgente
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-exito" /> Normal
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-info" /> Tú
            </span>
          </div>
        </div>

        {/* Lista de hospitales del radar */}
        <div className="flex h-[340px] flex-col">
          <div className="mb-3 flex items-baseline gap-2">
            <b className="text-3xl">{hospitales.length}</b>
            <span className="text-[13px] text-texto-suave">
              {hospitales.length === 1 ? 'hospital necesita' : 'hospitales necesitan'} tu sangre
              {urgentes > 0 && <b className="text-marca"> · {urgentes} urgente{urgentes > 1 ? 's' : ''}</b>}
            </span>
          </div>

          {hospitales.length === 0 ? (
            <div className="grid flex-1 place-items-center rounded-2xl bg-fondo p-6 text-center">
              <div>
                <IconHeartHandshake size={28} className="mx-auto text-texto-suave" />
                <p className="mt-2 font-semibold">Todo tranquilo por ahora</p>
                <p className="mt-1 text-xs text-texto-suave">Te avisaremos cuando un hospital necesite tu grupo.</p>
              </div>
            </div>
          ) : (
            <div className="-mr-1 flex-1 space-y-2 overflow-y-auto pr-1">
              {hospitales.map((h) => {
                const principal = h.solicitudes[0]
                const activo = elegido === h.hospital.id
                return (
                  <div
                    key={h.hospital.id}
                    onClick={() => setElegido(h.hospital.id)}
                    className={`cursor-pointer rounded-2xl border p-3 transition ${activo ? 'border-marca bg-marca-suave' : 'border-borde bg-white hover:bg-fondo'}`}
                  >
                    <div className="flex items-center gap-3">
                      <Cuadro tono={h.urgente ? 'solido' : 'neutro'} className="h-9 w-9">
                        <IconBuildingHospital size={18} />
                      </Cuadro>
                      <div className="min-w-0 flex-1">
                        <b className="block truncate text-[13px]">{h.hospital.razon_social}</b>
                        <small className="text-xs text-texto-suave">
                          {conUbicacion ? `${h.km.toFixed(1)} km · ` : ''}
                          {unidadesQueFaltan(principal)} {unidadesQueFaltan(principal) === 1 ? 'unidad' : 'unidades'}
                          {h.solicitudes.length > 1 ? ` · ${h.solicitudes.length} pedidos` : ''}
                        </small>
                      </div>
                      <GrupoSangre codigo={principal.tipo_sangre.codigo} tamano="sm" />
                    </div>
                    {activo && (
                      <div className="mt-3 flex items-center justify-between gap-2">
                        {h.urgente ? <Etiqueta tono="urgente">Urgente</Etiqueta> : <Etiqueta>Normal</Etiqueta>}
                        <Boton
                          variante="principal"
                          pequeno
                          disabled={bloqueada}
                          onClick={(e) => {
                            e.stopPropagation()
                            alAceptar(principal)
                          }}
                        >
                          <IconHeartHandshake size={14} />
                          Aceptar
                        </Boton>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </Tarjeta>
  )
}

export default RadarHospitales
