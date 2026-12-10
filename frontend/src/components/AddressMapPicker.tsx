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
  const { L: text } = useI18n();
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
      setError(text("地址解析失败，请稍后重试", "Could not find this address. Try again.", "Không thể tìm địa chỉ này. Vui lòng thử lại."));
    } finally {
      setLoading(false);
    }
  }

  function locateMe() {
    if (!navigator.geolocation) {
      setError(text("此浏览器不支持定位", "Location is not supported by this browser", "Trình duyệt không hỗ trợ định vị"));
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => void selectPoint(coords.latitude, coords.longitude), () => {
      setLoading(false);
      setError(text("无法获取当前位置", "Could not get your location", "Không thể lấy vị trí của bạn"));
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }

  useEffect(() => {
    locateMe();
  }, []);

  return (
    <div className="address-map-wrap">
      <div className="address-map-tools">
        <span>{loading ? text("正在识别地址…", "Finding address…", "Đang tìm địa chỉ…") : text("点击地图选择收货位置", "Tap the map to choose a delivery point", "Chạm bản đồ để chọn điểm giao hàng")}</span>
        <button type="button" className="text-button" onClick={locateMe}>{text("定位", "Locate me", "Vị trí của tôi")}</button>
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
