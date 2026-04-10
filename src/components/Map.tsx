"use client";

import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const redIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const blueIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

// Tatanagar / Jamshedpur
const defaultCenter: [number, number] = [22.8046, 86.2029];

function ChangeView({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

interface Hospital {
  id: string | number;
  name: string;
  latitude: number;
  longitude: number;
}

interface MapProps {
  incidents: any[];
  hospitals?: Hospital[];
  height?: string;
}

export default function Map({
  incidents,
  hospitals = [],
  height = "100%"
}: MapProps) {
  const center: [number, number] =
    incidents.length > 0
      ? [incidents[0].latitude, incidents[0].longitude]
      : hospitals.length > 0
      ? [hospitals[0].latitude, hospitals[0].longitude]
      : defaultCenter;

  return (
    <div style={{ height, width: '100%', borderRadius: '12px', overflow: 'hidden' }}>
      <MapContainer center={center} zoom={13} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ChangeView center={center} />

        {/* Victim Markers */}
        {incidents.map(inc => (
          <Marker
            key={`inc-${inc.id}`}
            position={[inc.latitude, inc.longitude]}
            icon={redIcon}
          >
            <Popup>
              <strong>🆘 SOS Incident</strong><br />
              {inc.status || 'Active SOS'}
            </Popup>
          </Marker>
        ))}

        {/* Hospital Markers */}
        {hospitals.map(h => (
          <Marker
            key={`hosp-${h.id}`}
            position={[h.latitude, h.longitude]}
            icon={blueIcon}
          >
            <Popup>
              <strong>🏥 {h.name}</strong><br />
              Emergency Center Notified
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
