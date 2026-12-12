import { useEffect, useState } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import type { LatLngExpression } from "leaflet";
import { useI18n } from "../lib/i18n";
import "leaflet/dist/leaflet.css";

const pin = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

function MapClick({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (event) => onPick(event.latlng.lat, event.latlng.lng) });
  return null;
}

function Recenter({ position }: { position: LatLngExpression }) {
  const map = useMap();
  useEffect(() => { map.setView(position); }, [map, position]);
  return null;
}

export function AddressMapPicker({ onAddress }: { onAddress: (address: string) => void }) {
  const { t } = useI18n();
  const [position, setPosition] = useState<[number, number]>([21.0285, 105.8542]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function selectPoint(lat: number, lng: number) {
    setPosition([lat, lng]);
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=vi,en,zh`);
      if (!response.ok) throw new Error("lookup");
      const data = await response.json() as { display_name?: string };
      if (!data.display_name) throw new Error("address");
      onAddress(data.display_name);
    } catch {
      setError(t("address.map.lookupFailed"));
    } finally {
      setLoading(false);
    }
  }

  function locateMe() {
    if (!navigator.geolocation) {
      setError(t("address.map.geolocationUnsupported"));
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => void selectPoint(coords.latitude, coords.longitude), () => {
      setLoading(false);
      setError(t("address.map.locationFailed"));
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }

  useEffect(() => {
    locateMe();
  }, []);

  return (
    <div className="address-map-wrap">
      <div className="address-map-tools">
        <span>{loading ? t("address.map.findingAddress") : t("address.map.chooseDeliveryPoint")}</span>
        <button type="button" className="text-button" onClick={locateMe}>{t("address.map.locateMe")}</button>
      </div>
      <MapContainer center={position} zoom={13} scrollWheelZoom className="address-map">
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <MapClick onPick={selectPoint} />
        <Recenter position={position} />
        <Marker position={position} icon={pin} />
      </MapContainer>
      {error ? <p className="form-error">{error}</p> : null}
    </div>
  );
}
