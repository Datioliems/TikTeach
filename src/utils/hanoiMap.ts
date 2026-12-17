import type { ClassPosting } from '../types/tikteach';

export interface HanoiGeoPoint {
  id: string;
  name: string;
  landmark: string;
  lat: number;
  lng: number;
  avgFee: number;
  hq?: boolean;
}

export const HANOI_GEO_POINTS: HanoiGeoPoint[] = [
  {
    id: 'Cầu Giấy',
    name: 'Quận Cầu Giấy',
    landmark: '118 Xuân Thủy · ĐH Quốc gia / Sư phạm',
    lat: 21.0367,
    lng: 105.7824,
    avgFee: 260000,
    hq: true,
  },
  {
    id: 'Ba Đình',
    name: 'Quận Ba Đình',
    landmark: 'Khu Kim Mã · Đội Cấn',
    lat: 21.0338,
    lng: 105.8143,
    avgFee: 270000,
  },
  {
    id: 'Tây Hồ',
    name: 'Quận Tây Hồ',
    landmark: 'Lạc Long Quân · Thụy Khuê',
    lat: 21.0695,
    lng: 105.8189,
    avgFee: 280000,
  },
  {
    id: 'Hoàn Kiếm',
    name: 'Quận Hoàn Kiếm',
    landmark: 'Hồ Gươm · Tràng Tiền',
    lat: 21.0285,
    lng: 105.8542,
    avgFee: 290000,
  },
  {
    id: 'Đống Đa',
    name: 'Quận Đống Đa',
    landmark: 'Chùa Bộc · ĐH Ngoại thương / Thủy lợi',
    lat: 21.0181,
    lng: 105.8292,
    avgFee: 250000,
  },
  {
    id: 'Hai Bà Trưng',
    name: 'Quận Hai Bà Trưng',
    landmark: 'Bạch Mai · ĐH Bách khoa / KTQD',
    lat: 21.0063,
    lng: 105.8473,
    avgFee: 260000,
  },
  {
    id: 'Thanh Xuân',
    name: 'Quận Thanh Xuân',
    landmark: 'Nguyễn Trãi · Ngã Tư Sở',
    lat: 20.9968,
    lng: 105.8068,
    avgFee: 235000,
  },
  {
    id: 'Nam Từ Liêm',
    name: 'Quận Nam Từ Liêm',
    landmark: 'Mỹ Đình · Mễ Trì',
    lat: 21.0189,
    lng: 105.7647,
    avgFee: 240000,
  },
  {
    id: 'Hà Đông',
    name: 'Quận Hà Đông',
    landmark: 'Quang Trung · Văn Quán',
    lat: 20.9718,
    lng: 105.7773,
    avgFee: 215000,
  },
  {
    id: 'Long Biên',
    name: 'Quận Long Biên',
    landmark: 'Nguyễn Văn Cừ · Việt Hưng',
    lat: 21.0456,
    lng: 105.8935,
    avgFee: 245000,
  },
];

export const HANOI_DEFAULT_ORIGIN = HANOI_GEO_POINTS[0];

export function isMappedHanoiDistrict(district?: string): boolean {
  return HANOI_GEO_POINTS.some((point) => point.id === district);
}

export function findHanoiPoint(districtName?: string): HanoiGeoPoint {
  if (!districtName) return HANOI_DEFAULT_ORIGIN;
  const clean = districtName.trim().toLowerCase();
  return (
    HANOI_GEO_POINTS.find(
      (p) => p.id.toLowerCase() === clean || p.name.toLowerCase().includes(clean)
    ) || HANOI_DEFAULT_ORIGIN
  );
}

/**
 * Haversine geodesic distance in kilometers.
 */
export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Computes realistic Hanoi urban motorbike road factor (~1.24x geodesic)
 * and estimated commute duration (avg 23 km/h inner-city Hanoi).
 */
export function calculateHanoiCommute(
  origin: { lat: number; lng: number; id?: string },
  targetDistrict: string
): { km: number; minutes: number; band: 'Rất gần' | 'Thuận tiện' | 'Xa hơn' } {
  const dest = findHanoiPoint(targetDistrict);
  if (origin.id && origin.id === dest.id) {
    return { km: 1.4, minutes: 6, band: 'Rất gần' };
  }
  const straight = haversineKm(origin.lat, origin.lng, dest.lat, dest.lng);
  const roadKm = Math.max(0.9, Math.round(straight * 1.24 * 10) / 10);
  const minutes = Math.max(5, Math.round((roadKm / 23) * 60));
  const band = roadKm <= 3.5 ? 'Rất gần' : roadKm <= 6.5 ? 'Thuận tiện' : 'Xa hơn';
  return { km: roadKm, minutes, band };
}

export function findNearestHanoiDistrict(lat: number, lng: number): HanoiGeoPoint {
  let best = HANOI_GEO_POINTS[0];
  let bestDist = Infinity;
  for (const pt of HANOI_GEO_POINTS) {
    const d = haversineKm(lat, lng, pt.lat, pt.lng);
    if (d < bestDist) {
      bestDist = d;
      best = pt;
    }
  }
  return best;
}

/**
 * Projects Hanoi lat/lng bounds cleanly onto SVG viewBox (460 x 340).
 */
const BOUNDS = {
  minLat: 20.958,
  maxLat: 21.084,
  minLng: 105.748,
  maxLng: 105.915,
};

export function projectHanoiToSvg(
  lat: number,
  lng: number,
  width = 460,
  height = 340,
  pad = 36
): { x: number; y: number } {
  const normX = (lng - BOUNDS.minLng) / (BOUNDS.maxLng - BOUNDS.minLng);
  const normY = (BOUNDS.maxLat - lat) / (BOUNDS.maxLat - BOUNDS.minLat);
  return {
    x: Math.round((pad + normX * (width - pad * 2)) * 10) / 10,
    y: Math.round((pad + normY * (height - pad * 2)) * 10) / 10,
  };
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function isClassOpenForApplications(cls: Pick<ClassPosting, 'moderationStatus' | 'status' | 'applicationDeadline' | 'applicationOpenAt'>, now = Date.now()): boolean {
  return cls.moderationStatus === 'Đã duyệt' &&
    (cls.status === 'Đang tuyển' || cls.status === 'Đã ứng tuyển') &&
    Date.parse(cls.applicationDeadline) >= now &&
    (!cls.applicationOpenAt || Date.parse(cls.applicationOpenAt) <= now);
}

export function estimateClassCommute(originDistrict: string, cls: Pick<ClassPosting, 'mode' | 'district'>) {
  if (cls.mode !== 'Trực tiếp' || !isMappedHanoiDistrict(cls.district)) return null;
  return calculateHanoiCommute(findHanoiPoint(originDistrict), cls.district);
}

export function getClassGeoLocation(cls: Pick<ClassPosting, 'id' | 'code' | 'district'>): { lat: number; lng: number } | null {
  const district = HANOI_GEO_POINTS.find((point) => point.id === cls.district);
  if (!district) return null;

  // Spread overlapping pins slightly around the same approximate district point.
  const hash = hashSeed(cls.id + ':' + cls.code);
  return {
    lat: district.lat + ((hash % 9) - 4) * 0.00022,
    lng: district.lng + (((hash >>> 8) % 9) - 4) * 0.00022,
  };
}
