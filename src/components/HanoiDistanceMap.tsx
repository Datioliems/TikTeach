import React, { useMemo, useState } from 'react';
import {
  Clock,
  Compass,
  Crosshair,
  MapPin,
  Navigation,
  RotateCcw,
} from 'lucide-react';
import { useTikTeach } from '../store/TikTeachContext';
import { formatVnd } from '../utils/format';
import {
  HANOI_GEO_POINTS,
  calculateHanoiCommute,
  findHanoiPoint,
  findNearestHanoiDistrict,
  projectHanoiToSvg,
} from '../utils/hanoiMap';

interface HanoiDistanceMapProps {
  originDistrict: string;
  onOriginChange: (district: string) => void;
  selectedDistrict?: string;
  onSelectDistrict?: (district: string) => void;
  maxDistanceKm?: number | null;
  onMaxDistanceChange?: (km: number | null) => void;
  mode?: 'classes' | 'tutors';
  onApplyDistrictFilter?: (district: string) => void;
}

const RADIUS_OPTIONS: { label: string; value: number | null }[] = [
  { label: 'Mọi khoảng cách', value: null },
  { label: '≤ 3 km', value: 3 },
  { label: '≤ 5 km', value: 5 },
  { label: '≤ 8 km', value: 8 },
];

export const HanoiDistanceMap: React.FC<HanoiDistanceMapProps> = ({
  originDistrict,
  onOriginChange,
  selectedDistrict,
  onSelectDistrict,
  maxDistanceKm = null,
  onMaxDistanceChange,
  mode = 'classes',
  onApplyDistrictFilter,
}) => {
  const { state, navigate } = useTikTeach();
  const [internalFocus, setInternalFocus] = useState<string>(
    selectedDistrict && selectedDistrict !== 'Tất cả'
      ? selectedDistrict
      : originDistrict || 'Cầu Giấy'
  );
  const [geoStatus, setGeoStatus] = useState<string>('');
  const [locating, setLocating] = useState(false);

  const focusedDistrictId =
    selectedDistrict && selectedDistrict !== 'Tất cả' ? selectedDistrict : internalFocus;

  const originGeo = useMemo(() => findHanoiPoint(originDistrict), [originDistrict]);
  const focusedGeo = useMemo(() => findHanoiPoint(focusedDistrictId), [focusedDistrictId]);

  const originSvg = useMemo(
    () => projectHanoiToSvg(originGeo.lat, originGeo.lng, 460, 340, 38),
    [originGeo]
  );
  const focusedSvg = useMemo(
    () => projectHanoiToSvg(focusedGeo.lat, focusedGeo.lng, 460, 340, 38),
    [focusedGeo]
  );

  const districtStats = useMemo(() => {
    const activeClasses = state.classes.filter(
      (c) => c.moderationStatus === 'Đã duyệt' && c.status !== 'Đã hủy'
    );
    return HANOI_GEO_POINTS.map((pt) => {
      const svg = projectHanoiToSvg(pt.lat, pt.lng, 460, 340, 38);
      const commute = calculateHanoiCommute(originGeo, pt.id);
      const openClasses = activeClasses.filter((c) => c.district === pt.id).length;
      const verifiedTutors = state.tutors.filter(
        (t) => t.districts.includes(pt.id) || t.homeDistrict === pt.id
      ).length;
      const withinRadius = maxDistanceKm === null || commute.km <= maxDistanceKm;
      return {
        ...pt,
        svg,
        commute,
        openClasses,
        verifiedTutors,
        withinRadius,
      };
    });
  }, [state.classes, state.tutors, originGeo, maxDistanceKm]);

  const focusedStat =
    districtStats.find((d) => d.id === focusedGeo.id) || districtStats[0];

  const handleGeolocate = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('Trình duyệt không hỗ trợ định vị GPS. Vui lòng chọn quận thủ công.');
      return;
    }
    setLocating(true);
    setGeoStatus('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nearest = findNearestHanoiDistrict(pos.coords.latitude, pos.coords.longitude);
        onOriginChange(nearest.id);
        setInternalFocus(nearest.id);
        setLocating(false);
        setGeoStatus(`Đã định vị điểm xuất phát gần nhất: ${nearest.name}.`);
      },
      () => {
        setLocating(false);
        setGeoStatus('Không thể truy cập vị trí trình duyệt. Bạn có thể chọn quận xuất phát trực tiếp.');
      },
      { timeout: 6000 }
    );
  };

  // Scale ratios derived from projection bounds (460x340, pad 38)
  const pxPerKmX = 22.2;
  const pxPerKmY = 18.8;

  return (
    <section
      aria-label="Bản đồ khoảng cách và thời gian di chuyển Hà Nội"
      className="overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)]"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] bg-[#F6F8F7] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <Compass className="h-5 w-5 text-[#C84B28]" aria-hidden="true" />
          <div>
            <h3 className="font-display text-[18px] font-bold text-[#0F241D]">
              Bản đồ khoảng cách &amp; thời gian di chuyển Hà Nội
            </h3>
            <p className="text-[12px] text-[#51605A]">
              Tính khoảng cách đường bộ ước tính và thời gian đi xe máy từ điểm xuất phát của bạn
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="map-origin-select" className="text-[13px] font-semibold text-[#51605A]">
            Xuất phát:
          </label>
          <select
            id="map-origin-select"
            value={originGeo.id}
            onChange={(e) => {
              onOriginChange(e.target.value);
              setGeoStatus('');
            }}
            className="min-h-[38px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[13px] font-semibold text-[#0F241D]"
          >
            {HANOI_GEO_POINTS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={locating}
            onClick={handleGeolocate}
            className="tt-press inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#1B5E4A] bg-white px-3 text-[13px] font-semibold text-[#1B5E4A] hover:bg-[#E8F2EE] disabled:opacity-60"
          >
            <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{locating ? 'Đang định vị…' : 'Định vị gần tôi'}</span>
          </button>
        </div>
      </div>

      {/* Radius Filters & Geolocation Status */}
      {(onMaxDistanceChange || geoStatus) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] bg-white px-5 py-2.5">
          {onMaxDistanceChange && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Bán kính di chuyển tối đa">
              <span className="mr-1 text-[13px] font-semibold text-[#51605A]">Bán kính lọc:</span>
              {RADIUS_OPTIONS.map((opt) => {
                const active = maxDistanceKm === opt.value;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => onMaxDistanceChange(opt.value)}
                    className={`tt-press min-h-[32px] rounded-lg px-3 text-[12px] font-semibold ${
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
          )}
          {geoStatus && (
            <p role="status" className="text-[12px] font-medium text-[#235699]">
              {geoStatus}
            </p>
          )}
        </div>
      )}

      {/* Split Map Canvas + Inspector */}
      <div className="grid lg:grid-cols-12">
        <div className="relative bg-[#EFF5F2] p-4 lg:col-span-7">
          <svg
            viewBox="0 0 460 340"
            className="h-[310px] w-full rounded-lg border border-[#D8DFDC] bg-[#F8FBFA]"
            role="img"
            aria-label="Sơ đồ khoảng cách các quận nội thành Hà Nội"
          >
            {/* Subtle cartographic grid */}
            <defs>
              <pattern id="hn-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path
                  d="M 32 0 L 0 0 0 32"
                  fill="none"
                  stroke="#E3ECE8"
                  strokeWidth="0.8"
                />
              </pattern>
            </defs>
            <rect width="460" height="340" fill="url(#hn-grid)" />

            {/* West Lake contour & Red River */}
            <ellipse cx="222" cy="86" rx="22" ry="13" fill="#D4EAE3" stroke="#99C7B7" strokeWidth="1" />
            <path
              d="M 235 0 Q 295 85, 315 160 T 355 340"
              fill="none"
              stroke="#BBDCD0"
              strokeWidth="18"
              strokeLinecap="round"
            />
            <text x="330" y="295" fontSize="9.5" fill="#467263" fontWeight="600">
              Sông Hồng
            </text>

            {/* Distance rings around origin */}
            {[3, 6].map((km) => (
              <ellipse
                key={km}
                cx={originSvg.x}
                cy={originSvg.y}
                rx={km * pxPerKmX}
                ry={km * pxPerKmY}
                fill={km === 3 ? 'rgba(27, 94, 74, 0.06)' : 'none'}
                stroke={km === 3 ? '#1B5E4A' : '#8AA399'}
                strokeDasharray="4 4"
                strokeWidth={km === 3 ? 1.3 : 1}
              />
            ))}

            {/* Route line from Origin to Focused District */}
            {focusedStat.id !== originGeo.id && (
              <g>
                <line
                  x1={originSvg.x}
                  y1={originSvg.y}
                  x2={focusedSvg.x}
                  y2={focusedSvg.y}
                  stroke="#C84B28"
                  strokeWidth="2.4"
                  strokeDasharray="5 4"
                />
                <rect
                  x={(originSvg.x + focusedSvg.x) / 2 - 34}
                  y={(originSvg.y + focusedSvg.y) / 2 - 11}
                  width="68"
                  height="20"
                  rx="6"
                  fill="#0F241D"
                />
                <text
                  x={(originSvg.x + focusedSvg.x) / 2}
                  y={(originSvg.y + focusedSvg.y) / 2 + 2.5}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="10"
                  fontWeight="700"
                >
                  {focusedStat.commute.km} km
                </text>
              </g>
            )}

            {/* District Nodes */}
            {districtStats.map((node) => {
              const isOrigin = node.id === originGeo.id;
              const isFocused = node.id === focusedStat.id;
              const count = mode === 'classes' ? node.openClasses : node.verifiedTutors;
              const radius = isFocused || isOrigin ? 18 : 14;
              const fillColor = isOrigin
                ? '#C84B28'
                : isFocused
                ? '#0F241D'
                : node.withinRadius
                ? '#FFFFFF'
                : '#ECEFED';
              const strokeColor = isOrigin
                ? '#9A3412'
                : isFocused
                ? '#C84B28'
                : node.withinRadius
                ? '#1B5E4A'
                : '#BAC4C0';

              return (
                <g
                  key={node.id}
                  onClick={() => {
                    setInternalFocus(node.id);
                    onSelectDistrict?.(node.id);
                  }}
                  className="cursor-pointer"
                  opacity={node.withinRadius ? 1 : 0.45}
                >
                  <circle
                    cx={node.svg.x}
                    cy={node.svg.y}
                    r={radius}
                    fill={fillColor}
                    stroke={strokeColor}
                    strokeWidth={isFocused || isOrigin ? 2.5 : 1.5}
                  />
                  <text
                    x={node.svg.x}
                    y={node.svg.y + 4}
                    textAnchor="middle"
                    fill={isOrigin || isFocused ? '#FFFFFF' : '#0F241D'}
                    fontSize="10.5"
                    fontWeight="700"
                  >
                    {count}
                  </text>
                  <text
                    x={node.svg.x}
                    y={node.svg.y + radius + 12}
                    textAnchor="middle"
                    fill="#0F241D"
                    fontSize="10.5"
                    fontWeight={isFocused || isOrigin ? '700' : '600'}
                  >
                    {node.id}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#51605A]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#C84B28]" />
                <span>Điểm xuất phát ({originGeo.id})</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0F241D]" />
                <span>Quận đang xem</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full border border-dashed border-[#1B5E4A]" />
                <span>Vòng 3 km &amp; 6 km</span>
              </span>
            </div>
            <span>Số trong vòng tròn: {mode === 'classes' ? 'số lớp mở' : 'gia sư hoạt động'}</span>
          </div>
        </div>

        {/* Right District Commute Inspector */}
        <div className="flex flex-col justify-between border-t border-[#D8DFDC] bg-white p-5 lg:col-span-5 lg:border-l lg:border-t-0">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="tt-kicker text-[#C84B28]">Tuyến dự kiến</p>
                <h4 className="font-display mt-1 text-[22px] font-bold text-[#0F241D]">
                  {focusedStat.name}
                </h4>
                <p className="mt-0.5 text-[13px] text-[#51605A]">{focusedStat.landmark}</p>
              </div>
              <span
                className={`rounded-md border px-2.5 py-1 text-[12px] font-bold ${
                  focusedStat.commute.band === 'Rất gần'
                    ? 'border-[#1B5E4A]/40 bg-[#E8F2EE] text-[#1B5E4A]'
                    : focusedStat.commute.band === 'Thuận tiện'
                    ? 'border-[#235699]/40 bg-[#EBF2FB] text-[#235699]'
                    : 'border-[#F0C4B4] bg-[#FDF0EA] text-[#9A3412]'
                }`}
              >
                {focusedStat.commute.band}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-3.5">
              <div>
                <span className="flex items-center gap-1 text-[12px] text-[#51605A]">
                  <Navigation className="h-3.5 w-3.5 text-[#C84B28]" aria-hidden="true" />
                  <span>Quãng đường từ {originGeo.id}</span>
                </span>
                <p className="font-mono-tabular mt-1 text-[20px] font-extrabold text-[#0F241D]">
                  {focusedStat.commute.km} km
                </p>
              </div>
              <div>
                <span className="flex items-center gap-1 text-[12px] text-[#51605A]">
                  <Clock className="h-3.5 w-3.5 text-[#1B5E4A]" aria-hidden="true" />
                  <span>Thời gian xe máy</span>
                </span>
                <p className="font-mono-tabular mt-1 text-[20px] font-extrabold text-[#1B5E4A]">
                  ~{focusedStat.commute.minutes} phút
                </p>
              </div>
            </div>

            <dl className="mt-4 space-y-2.5 text-[14px]">
              <div className="flex justify-between border-b border-[#D8DFDC] pb-2">
                <dt className="text-[#51605A]">Lớp đang mở nhận gia sư</dt>
                <dd className="font-mono-tabular font-bold text-[#0F241D]">
                  {focusedStat.openClasses} lớp
                </dd>
              </div>
              <div className="flex justify-between border-b border-[#D8DFDC] pb-2">
                <dt className="text-[#51605A]">Gia sư nhận dạy khu vực</dt>
                <dd className="font-mono-tabular font-bold text-[#1B5E4A]">
                  {focusedStat.verifiedTutors} gia sư
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#51605A]">Học phí tham khảo</dt>
                <dd className="font-mono-tabular font-bold text-[#C84B28]">
                  {formatVnd(focusedStat.avgFee)}/buổi
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {onApplyDistrictFilter ? (
              <button
                type="button"
                onClick={() => onApplyDistrictFilter(focusedStat.id)}
                className="tt-press inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0F241D] px-4 text-[13px] font-semibold text-white hover:bg-[#1B5E4A]"
              >
                <MapPin className="h-3.5 w-3.5 text-[#E0633C]" aria-hidden="true" />
                <span>Lọc tại {focusedStat.id}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/lop-hoc?khuvuc=${encodeURIComponent(focusedStat.id)}&xuatPhat=${encodeURIComponent(originGeo.id)}`
                  )
                }
                className="tt-press inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0F241D] px-4 text-[13px] font-semibold text-white hover:bg-[#1B5E4A]"
              >
                <MapPin className="h-3.5 w-3.5 text-[#E0633C]" aria-hidden="true" />
                <span>Xem lớp tại {focusedStat.id}</span>
              </button>
            )}

            {onMaxDistanceChange && maxDistanceKm !== null && (
              <button
                type="button"
                onClick={() => onMaxDistanceChange(null)}
                className="tt-press inline-flex min-h-[42px] items-center gap-1 rounded-lg border border-[#D8DFDC] px-3 text-[13px] font-semibold text-[#51605A] hover:bg-[#ECEFED]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bỏ giới hạn</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
