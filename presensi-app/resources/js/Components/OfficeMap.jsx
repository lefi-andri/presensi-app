import { useEffect, useState } from 'react';
import { icon, latLng } from 'leaflet';
import { Circle, MapContainer, Marker, TileLayer, Tooltip, useMapEvents } from 'react-leaflet';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerIconRetina from 'leaflet/dist/images/marker-icon-2x.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import 'leaflet/dist/leaflet.css';

const officeIcon = icon({ iconUrl: markerIcon, iconRetinaUrl: markerIconRetina, shadowUrl: markerShadow, iconSize: [25, 41], iconAnchor: [12, 41], tooltipAnchor: [16, -28], shadowSize: [41, 41] });

function MapInteractions({ latitude, longitude, radius, onChange, disabled }) {
    const map = useMapEvents({
        click(event) {
            if (!disabled) {
                const point = event.latlng.wrap();
                onChange(point.lat, point.lng);
            }
        },
    });
    useEffect(() => {
        if (latitude !== null && longitude !== null) {
            map.fitBounds(latLng(latitude, longitude).toBounds(Math.max((radius ?? 100) * 2.5, 100)), { maxZoom: 18, padding: [25, 25], animate: false });
        }
    }, [map, latitude, longitude, radius]);
    useEffect(() => {
        const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
        observer.observe(map.getContainer());
        return () => observer.disconnect();
    }, [map]);
    return null;
}

export default function OfficeMap({ latitude, longitude, radius, onChange, disabled = false }) {
    const [tileError, setTileError] = useState(false);
    const hasPosition = latitude !== null && longitude !== null;
    const position = hasPosition ? [latitude, longitude] : null;
    const safeRadius = Number.isFinite(Number(radius)) && Number(radius) > 0 && Number(radius) <= 10000 ? Number(radius) : null;
    return <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Klik peta untuk menandai kantor atau geser pin. Lingkaran menunjukkan area presensi sesuai radius GPS.</p>
        <div role="region" aria-label="Peta lokasi kantor" className={`relative isolate overflow-hidden rounded-lg border ${disabled ? 'pointer-events-none opacity-60' : ''}`}>
            <MapContainer center={position ?? [-2.5, 118]} zoom={hasPosition ? 16 : 4} minZoom={2} maxZoom={19} scrollWheelZoom={false} worldCopyJump style={{ height: 340, width: '100%' }}>
                <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' eventHandlers={{ tileerror: () => setTileError(true), tileload: () => setTileError(false) }} />
                <MapInteractions latitude={latitude} longitude={longitude} radius={safeRadius} onChange={onChange} disabled={disabled} />
                {position && <>
                    <Marker position={position} icon={officeIcon} draggable={!disabled} alt="Titik kantor" title="Pin kantor — geser untuk memindahkan" eventHandlers={{ dragend: event => { if (!disabled) { const point = event.target.getLatLng().wrap(); onChange(point.lat, point.lng); } } }}>
                        <Tooltip>Kantor · {latitude.toFixed(6)}, {longitude.toFixed(6)}</Tooltip>
                    </Marker>
                    {safeRadius && <Circle center={position} radius={safeRadius} pathOptions={{ color: '#2563eb', fillColor: '#3b82f6', fillOpacity: 0.14, weight: 2 }} interactive={false} />}
                </>}
            </MapContainer>
        </div>
        {tileError && <p role="status" className="text-xs text-amber-700 dark:text-amber-400">Sebagian peta belum termuat. Periksa koneksi internet; koordinat tetap bisa diisi secara manual.</p>}
        {!hasPosition && <p className="text-xs text-muted-foreground">Belum ada titik kantor. Tampilan awal peta hanya panduan; klik lokasi yang benar sebelum menyimpan.</p>}
        {hasPosition && safeRadius && <MapRadiusPreview latitude={latitude} longitude={longitude} radius={safeRadius} />}
    </div>;
}

function MapRadiusPreview({ radius }) {
    return <p className="text-xs text-muted-foreground">Radius area kantor: <span className="font-medium text-foreground">{radius.toLocaleString('id-ID')} meter</span>. Gunakan tombol +/− pada peta untuk menyesuaikan perbesaran.</p>;
}
