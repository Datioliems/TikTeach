import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  ArrowRight,
  Clock,
  Crosshair,
  LocateFixed,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Users,
} from 'lucide-react';
import { useTikTeach } from '../store/TikTeachContext';
import { ClassPosting } from '../types/tikteach';
import { formatVnd } from '../utils/format';
import {
  HANOI_GEO_POINTS,
  calculateCoordsCommute,
  findHanoiPoint,
  findNearestHanoiDistrict,
  getClassGeoLocation,
} from '../utils/hanoiMap';
import { getClassCoverImage } from '../utils/textbookCovers';
import { ResilientImage, StatusBadge } from './ui/SharedUI';

export interface OsmClassMapProps {
  originDistrict: string;
  onOriginChange: (district: string) => void;
  maxDistanceKm: number | null;
  onMaxDistanceChange: (km: number | null) => void;
  classes?: ClassPosting[];
  activeSubject?: string;
  onSubjectChange?: (subject: string) => void;
  modeFilter?: string;
}

interface PlottedClassItem {
  cls: ClassPosting;
  geo: { lat: number; lng: number; streetHint: string };
  commute: { km: number; minutes: number; band: 'Rất gần' | 'Thuận tiện' | 'Xa hơn' };
  appCount: number;
  withinRadius: boolean;
}

const RADIUS_OPTIONS: { label: string; value: number | null }[] = [
  { label: 'Mọi khoảng cách', value: null },
  { label: '≤ 3 km', value: 3 },
  { label: '≤ 5 km', value: 5 },
  { label: '≤ 8 km', value: 8 },
  { label: '≤ 12 km', value: 12 },
];

function createClassPinElement(
  item: PlottedClassItem,
  isSelected: boolean
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = [
    'tt-osm-class-pin',
    isSelected ? 'is-selected' : '',
    item.cls.mode === 'Trực tuyến' ? 'is-online' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const subj = document.createElement('span');
  const gradeShort = item.cls.grade.replace('Lớp ', '');
  subj.textContent = `${item.cls.subject} ${gradeShort}`;

  const dot = document.createElement('span');
  dot.textContent = '·';

  const fee = document.createElement('span');
  fee.className = 'tt-osm-class-pin-fee';
  fee.textContent = `${Math.round(item.cls.feePerSession / 1000)}k`;

  wrapper.appendChild(subj);
  wrapper.appendChild(dot);
  wrapper.appendChild(fee);
  return wrapper;
}

function createOriginPinElement(): HTMLElement {
  const pin = document.createElement('div');
  pin.className = 'tt-osm-origin-pin';
  const inner = document.createElement('span');
  inner.style.width = '8px';
  inner.style.height = '8px';
  inner.style.borderRadius = '9999px';
  inner.style.backgroundColor = '#ffffff';
  pin.appendChild(inner);
  return pin;
}

export const OsmClassMap: React.FC<OsmClassMapProps> = ({
  originDistrict,
  onOriginChange,
  maxDistanceKm,
  onMaxDistanceChange,
  classes,
  activeSubject = 'Tất cả',
  onSubjectChange,
}) => {
  const { state, navigate } = useTikTeach();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const radiusLayerRef = useRef<L.Circle | null>(null);
  const originMarkerRef = useRef<L.Marker | null>(null);

  const [gpsOrigin, setGpsOrigin] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoStatus, setGeoStatus] = useState('');
  const [tileNotice, setTileNotice] = useState(false);
  const [localSubject, setLocalSubject] = useState<string>(activeSubject);
  const [includeOnline, setIncludeOnline] = useState(true);
  const [selectedClassId, setSelectedClassId] = useState<string>('');

  useEffect(() => {
    setLocalSubject(activeSubject);
  }, [activeSubject]);

  const originDistrictGeo = useMemo(() => findHanoiPoint(originDistrict), [originDistrict]);
  const originPoint = useMemo(
    () =>
      gpsOrigin
        ? { lat: gpsOrigin.lat, lng: gpsOrigin.lng, label: `Vị trí GPS gần ${originDistrictGeo.id}` }
        : { lat: originDistrictGeo.lat, lng: originDistrictGeo.lng, label: originDistrictGeo.name },
    [gpsOrigin, originDistrictGeo]
  );

  const sourceClasses = useMemo(() => {
    if (classes) return classes;
    return state.classes.filter((c) => c.moderationStatus === 'Đã duyệt' && c.status !== 'Đã hủy');
  }, [classes, state.classes]);

  const plottedClasses = useMemo<PlottedClassItem[]>(() => {
    return sourceClasses
      .filter((c) => {
        if (!includeOnline && c.mode === 'Trực tuyến') return false;
        if (localSubject !== 'Tất cả' && localSubject !== 'Trực tuyến' && c.subject !== localSubject) {
          return false;
        }
        if (localSubject === 'Trực tuyến' && c.mode !== 'Trực tuyến') return false;
        return true;
      })
      .map((cls) => {
        const geo = getClassGeoLocation(cls);
        const commute = calculateCoordsCommute(originPoint, geo);
        const withinRadius =
          maxDistanceKm === null || cls.mode === 'Trực tuyến' || commute.km <= maxDistanceKm;
        const appCount = state.applications.filter((a) => a.classId === cls.id).length;
        return {
          cls,
          geo,
          commute,
          appCount,
          withinRadius,
        };
      })
      .filter((item) => item.withinRadius)
      .sort((a, b) => a.commute.km - b.commute.km);
  }, [sourceClasses, includeOnline, localSubject, originPoint, maxDistanceKm, state.applications]);

  const selectedItem = useMemo(() => {
    return (
      plottedClasses.find((item) => item.cls.id === selectedClassId) ||
      plottedClasses[0] ||
      null
    );
  }, [plottedClasses, selectedClassId]);

  useEffect(() => {
    if (plottedClasses.length > 0 && !plottedClasses.some((p) => p.cls.id === selectedClassId)) {
      setSelectedClassId(plottedClasses[0].cls.id);
    }
  }, [plottedClasses, selectedClassId]);

  // Initialize Leaflet OpenStreetMap instance once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: [originPoint.lat, originPoint.lng],
      zoom: 13,
      zoomControl: false,
      attributionControl: true,
    });

    const tileLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    });

    tileLayer.on('tileerror', () => {
      setTileNotice(true);
    });
    tileLayer.on('tileload', () => {
      setTileNotice(false);
    });

    tileLayer.addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    markersLayerRef.current = markersLayer;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        map.invalidateSize();
      });
      observer.observe(container);
    }

    return () => {
      window.clearTimeout(resizeTimer);
      observer?.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      radiusLayerRef.current = null;
      originMarkerRef.current = null;
    };
  }, []);

  // Re-center smoothly when origin changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const zoom = maxDistanceKm && maxDistanceKm <= 3 ? 14 : maxDistanceKm && maxDistanceKm <= 6 ? 13 : 12;
    map.setView([originPoint.lat, originPoint.lng], zoom, { animate: true });
  }, [originPoint.lat, originPoint.lng, maxDistanceKm]);

  // Sync origin marker, radius circle, and surrounding class pins
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !markersLayer) return;

    markersLayer.clearLayers();

    if (radiusLayerRef.current) {
      radiusLayerRef.current.remove();
      radiusLayerRef.current = null;
    }
    if (originMarkerRef.current) {
      originMarkerRef.current.remove();
      originMarkerRef.current = null;
    }

    if (maxDistanceKm !== null) {
      radiusLayerRef.current = L.circle([originPoint.lat, originPoint.lng], {
        radius: maxDistanceKm * 1000,
        color: '#1B5E4A',
        weight: 1.5,
        dashArray: '6 5',
        fillColor: '#1B5E4A',
        fillOpacity: 0.08,
      }).addTo(map);
    }

    const originIcon = L.divIcon({
      className: 'tt-osm-div-icon',
      html: createOriginPinElement(),
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    originMarkerRef.current = L.marker([originPoint.lat, originPoint.lng], {
      icon: originIcon,
      zIndexOffset: 900,
    })
      .bindTooltip(originPoint.label, { direction: 'top', offset: [0, -12] })
      .addTo(map);

    plottedClasses.forEach((item) => {
      const isSelected = selectedItem?.cls.id === item.cls.id;
      const icon = L.divIcon({
        className: 'tt-osm-div-icon',
        html: createClassPinElement(item, isSelected),
        iconSize: [110, 28],
        iconAnchor: [55, 14],
      });

      const marker = L.marker([item.geo.lat, item.geo.lng], {
        icon,
        zIndexOffset: isSelected ? 800 : 200,
      });

      marker.on('click', () => {
        setSelectedClassId(item.cls.id);
        map.panTo([item.geo.lat, item.geo.lng], { animate: true });
      });

      markersLayer.addLayer(marker);
    });
  }, [originPoint, maxDistanceKm, plottedClasses, selectedItem]);

  const handleGeolocate = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('Trình duyệt không hỗ trợ định vị. Hãy chọn quận xuất phát ở bên cạnh.');
      return;
    }
    setLocating(true);
    setGeoStatus('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const nearest = findNearestHanoiDistrict(latitude, longitude);
        setGpsOrigin({ lat: latitude, lng: longitude });
        onOriginChange(nearest.id);
        setLocating(false);
        setGeoStatus(`Đã định vị vị trí thực tế (gần ${nearest.name}).`);
      },
      () => {
        setLocating(false);
        setGeoStatus('Chưa lấy được vị trí GPS. Bạn có thể chọn quận xuất phát trực tiếp.');
      },
      { timeout: 6000 }
    );
  };

  const handleSelectListItem = (item: PlottedClassItem) => {
    setSelectedClassId(item.cls.id);
    const map = mapInstanceRef.current;
    if (map) {
      map.setView([item.geo.lat, item.geo.lng], Math.max(map.getZoom(), 14), { animate: true });
    }
  };

  const handleFitNearby = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (plottedClasses.length === 0) {
      map.setView([originPoint.lat, originPoint.lng], 13, { animate: true });
      return;
    }
    const pts: L.LatLngExpression[] = [
      [originPoint.lat, originPoint.lng],
      ...plottedClasses.map((p) => [p.geo.lat, p.geo.lng] as L.LatLngExpression),
    ];
    map.fitBounds(L.latLngBounds(pts), { padding: [42, 42], maxZoom: 14, animate: true });
  };

  const mapSubjects = ['Tất cả', 'Toán', 'Tiếng Anh', 'Vật lý', 'Hóa học', 'Ngữ văn', 'Tin học'];

  return (
    <section
      aria-label="Bản đồ lớp học quanh bạn trên OpenStreetMap"
      className="overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)]"
    >
      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 border-b border-[#D8DFDC] bg-[#F6F8F7] px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-2.5">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#C84B28]" aria-hidden="true" />
          <div>
            <h2 className="font-display text-[20px] font-bold leading-snug text-[#0F241D]">
              Bản đồ lớp học xung quanh bạn
            </h2>
            <p className="mt-0.5 text-[14px] text-[#51605A]">
              Chạm vào từng điểm lớp trên bản đồ đường phố để xem khoảng cách, học phí và nhận lớp
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="flex items-center gap-2">
            <label htmlFor="osm-origin-district" className="shrink-0 text-[14px] font-semibold text-[#51605A]">
              Vị trí của bạn:
            </label>
            <select
              id="osm-origin-district"
              value={originDistrictGeo.id}
              onChange={(e) => {
                setGpsOrigin(null);
                setGeoStatus('');
                onOriginChange(e.target.value);
              }}
              className="min-h-[44px] flex-1 rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px] font-semibold text-[#0F241D] sm:flex-none"
            >
              {HANOI_GEO_POINTS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={locating}
            onClick={handleGeolocate}
            className="tt-press inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#1B5E4A] bg-white px-4 text-[14px] font-semibold text-[#1B5E4A] hover:bg-[#E8F2EE] disabled:opacity-60 sm:w-auto"
          >
            <Crosshair className="h-4 w-4" aria-hidden="true" />
            <span>{locating ? 'Đang định vị…' : 'Định vị gần tôi'}</span>
          </button>
        </div>
      </div>

      {/* Radius + Subject Strip */}
      <div className="flex flex-col gap-3 border-b border-[#D8DFDC] bg-white px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Bán kính tìm lớp quanh bạn">
            <span className="text-[13px] font-semibold text-[#51605A]">Bán kính:</span>
            {RADIUS_OPTIONS.map((opt) => {
              const active = maxDistanceKm === opt.value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => onMaxDistanceChange(opt.value)}
                  className={`tt-press min-h-[38px] rounded-lg px-3 text-[13px] font-semibold ${
                    active
                      ? 'bg-[#0F241D] text-white'
                      : 'border border-[#D8DFDC] bg-[#F6F8F7] text-[#0F241D] hover:bg-[#ECEFED]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-3 text-[13px] font-semibold text-[#0F241D]">
            <input
              type="checkbox"
              checked={includeOnline}
              onChange={(e) => setIncludeOnline(e.target.checked)}
              className="h-4 w-4 accent-[#235699]"
            />
            <span>Hiện cả lớp trực tuyến</span>
          </label>
        </div>

        {onSubjectChange && (
          <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap" role="group" aria-label="Lọc môn trên bản đồ">
            <span className="shrink-0 text-[13px] font-semibold text-[#51605A]">Môn trên bản đồ:</span>
            {mapSubjects.map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => {
                  setLocalSubject(sub);
                  onSubjectChange(sub);
                }}
                className={`tt-press shrink-0 min-h-[34px] rounded-lg px-3 text-[13px] font-semibold ${
                  localSubject === sub
                    ? 'bg-[#1B5E4A] text-white'
                    : 'border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        )}

        {geoStatus && (
          <p role="status" className="text-[13px] font-medium text-[#235699]">
            {geoStatus}
          </p>
        )}
      </div>

      {/* Main Split View: OpenStreetMap Canvas + Class Inspector */}
      <div className="grid lg:grid-cols-12">
        <div className="relative border-b border-[#D8DFDC] lg:col-span-7 lg:border-b-0 lg:border-r">
          <div
            ref={mapContainerRef}
            className="h-[360px] w-full sm:h-[440px] lg:h-[500px]"
            aria-label="Khung bản đồ OpenStreetMap hiển thị các lớp đang tuyển"
          />

          {/* Floating Map Controls (Zoom + Fit Nearby) */}
          <div className="pointer-events-none absolute right-3 top-3 z-[400] flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => mapInstanceRef.current?.zoomIn()}
              aria-label="Phóng to bản đồ"
              className="pointer-events-auto tt-press flex h-10 w-10 items-center justify-center rounded-lg border border-[#D8DFDC] bg-white/95 text-[#0F241D] shadow-sm hover:bg-[#ECEFED]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => mapInstanceRef.current?.zoomOut()}
              aria-label="Thu nhỏ bản đồ"
              className="pointer-events-auto tt-press flex h-10 w-10 items-center justify-center rounded-lg border border-[#D8DFDC] bg-white/95 text-[#0F241D] shadow-sm hover:bg-[#ECEFED]"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleFitNearby}
              aria-label="Bao quát tất cả lớp xung quanh"
              title="Bao quát các lớp xung quanh"
              className="pointer-events-auto tt-press flex h-10 w-10 items-center justify-center rounded-lg border border-[#D8DFDC] bg-white/95 text-[#1B5E4A] shadow-sm hover:bg-[#E8F2EE]"
            >
              <LocateFixed className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Count + Legend Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D8DFDC] bg-[#F6F8F7] px-4 py-2.5 text-[12px] text-[#51605A]">
            <div className="flex flex-wrap items-center gap-3.5">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F241D]">
                <span className="h-3 w-3 rounded-full border-2 border-white bg-[#1B5E4A] ring-1 ring-[#1B5E4A]" />
                Vị trí của bạn
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-4 rounded border border-[#0F241D] bg-white" />
                Lớp trực tiếp
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-4 rounded border border-[#235699] bg-white" />
                Trực tuyến
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#C84B28]">
                <span className="h-3 w-4 rounded bg-[#C84B28]" />
                Đang chọn
              </span>
            </div>
            <span className="font-mono-tabular font-semibold text-[#0F241D]">
              {plottedClasses.length} lớp trong phạm vi
            </span>
          </div>

          {tileNotice && (
            <div className="border-t border-[#F0C4B4] bg-[#FDF0EA] px-4 py-2 text-[12px] text-[#9A3412]">
              Nền bản đồ OpenStreetMap đang tải chậm, vị trí lớp và khoảng cách vẫn hiển thị chính xác.
            </div>
          )}
        </div>

        {/* Right Side: Selected Class Detail + Nearby List */}
        <div className="flex flex-col justify-between bg-[#F6F8F7] lg:col-span-5">
          {selectedItem ? (
            <div className="border-b border-[#D8DFDC] bg-white p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  {(() => {
                    const mapCover = getClassCoverImage(
                      selectedItem.cls.subject,
                      selectedItem.cls.grade
                    );
                    return (
                      <ResilientImage
                        src={mapCover.src}
                        alt={mapCover.alt}
                        width={64}
                        height={88}
                        className="h-[84px] w-[62px] shrink-0 rounded-md border border-[#D8DFDC] bg-[#F6F8F7] p-1 object-contain"
                      />
                    );
                  })()}
                  <div className="min-w-0">
                    <p className="font-mono-tabular text-[12px] font-bold text-[#51605A]">
                      {selectedItem.cls.code} · {selectedItem.cls.mode}
                    </p>
                    <h3 className="font-display mt-0.5 text-[21px] font-bold text-[#0F241D]">
                      {selectedItem.cls.subject} {selectedItem.cls.grade}
                    </h3>
                  </div>
                </div>
                <StatusBadge status={selectedItem.cls.status} />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-3 text-[13px]">
                <div>
                  <span className="text-[#51605A]">Học phí đề xuất</span>
                  <p className="font-mono-tabular mt-0.5 text-[16px] font-bold text-[#C84B28]">
                    {formatVnd(selectedItem.cls.feePerSession)}/buổi
                  </p>
                </div>
                <div>
                  <span className="text-[#51605A]">Khoảng cách đi xe</span>
                  <p className="font-mono-tabular mt-0.5 flex items-center gap-1 text-[15px] font-bold text-[#1B5E4A]">
                    <Navigation className="h-3.5 w-3.5 text-[#C84B28]" aria-hidden="true" />
                    {selectedItem.cls.mode === 'Trực tuyến'
                      ? 'Dạy trực tuyến'
                      : `${selectedItem.commute.km} km · ~${selectedItem.commute.minutes} phút`}
                  </p>
                </div>
              </div>

              <dl className="mt-3 space-y-1.5 text-[14px]">
                <div className="flex items-start gap-2 text-[#0F241D]">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
                  <span>
                    <strong>{selectedItem.cls.district}</strong> · Khu {selectedItem.geo.streetHint}
                  </span>
                </div>
                <div className="flex items-start gap-2 text-[#51605A]">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#51605A]" aria-hidden="true" />
                  <span>{selectedItem.cls.scheduleText}</span>
                </div>
                <div className="flex items-start gap-2 text-[#51605A]">
                  <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#51605A]" aria-hidden="true" />
                  <span>{selectedItem.appCount} gia sư đã ứng tuyển</span>
                </div>
              </dl>

              <p className="mt-3 line-clamp-2 text-[14px] text-[#51605A]">
                {selectedItem.cls.requirements}
              </p>

              <div className="mt-4">
                <a
                  href={`/lop-hoc/${selectedItem.cls.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(`/lop-hoc/${selectedItem.cls.id}`);
                  }}
                  className="tt-press inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#0F241D] px-4 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
                >
                  <span>Xem chi tiết &amp; Nhận lớp</span>
                  <ArrowRight className="h-4 w-4 text-[#E0633C]" aria-hidden="true" />
                </a>
              </div>
            </div>
          ) : (
            <div className="border-b border-[#D8DFDC] bg-white p-5 text-[14px] text-[#51605A]">
              Chưa có lớp nào nằm trong bán kính đang chọn. Thử tăng bán kính hoặc chọn môn khác.
            </div>
          )}

          {/* Compact Scrollable Nearby List */}
          <div className="flex-1 p-4">
            <p className="mb-2.5 text-[13px] font-bold text-[#0F241D]">
              Xếp theo khoảng cách gần nhất ({plottedClasses.length} lớp)
            </p>
            <div className="max-h-[220px] space-y-2 overflow-y-auto pr-1">
              {plottedClasses.map((item) => {
                const active = selectedItem?.cls.id === item.cls.id;
                return (
                  <button
                    key={item.cls.id}
                    type="button"
                    onClick={() => handleSelectListItem(item)}
                    className={`tt-press flex min-h-[54px] w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left ${
                      active
                        ? 'border-[#C84B28] bg-[#FDF0EA]'
                        : 'border-[#D8DFDC] bg-white hover:border-[#0F241D]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-bold text-[#0F241D]">
                        {item.cls.subject} {item.cls.grade} · {item.cls.district}
                      </p>
                      <p className="truncate text-[12px] text-[#51605A]">
                        {item.geo.streetHint} · {item.cls.mode}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono-tabular text-[13px] font-bold text-[#C84B28]">
                        {formatVnd(item.cls.feePerSession)}
                      </p>
                      <p className="font-mono-tabular text-[12px] font-semibold text-[#1B5E4A]">
                        {item.cls.mode === 'Trực tuyến'
                          ? 'Online'
                          : `${item.commute.km} km · ~${item.commute.minutes}p`}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
