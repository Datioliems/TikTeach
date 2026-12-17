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

const DISTRICT_STREET_ANCHORS: Record<string, { street: string; lat: number; lng: number }[]> = {
  'Cầu Giấy': [
    { street: 'Xuân Thủy · Dịch Vọng Hậu', lat: 21.0368, lng: 105.7826 },
    { street: 'Trần Thái Tông · Dịch Vọng', lat: 21.0319, lng: 105.7892 },
    { street: 'Hoàng Quốc Việt · Nghĩa Đô', lat: 21.0462, lng: 105.7921 },
    { street: 'Trung Kính · Yên Hòa', lat: 21.0188, lng: 105.7929 },
  ],
  'Đống Đa': [
    { street: 'Chùa Bộc · Quang Trung', lat: 21.0086, lng: 105.8268 },
    { street: 'Thái Hà · Trung Liệt', lat: 21.0124, lng: 105.8211 },
    { street: 'Xã Đàn · Nam Đồng', lat: 21.0159, lng: 105.8336 },
    { street: 'Láng Hạ · Thành Công', lat: 21.0189, lng: 105.8142 },
  ],
  'Ba Đình': [
    { street: 'Kim Mã · Ngọc Khánh', lat: 21.0315, lng: 105.8139 },
    { street: 'Đội Cấn · Liễu Giai', lat: 21.0364, lng: 105.8185 },
    { street: 'Phan Đình Phùng · Quán Thánh', lat: 21.0402, lng: 105.8411 },
  ],
  'Thanh Xuân': [
    { street: 'Nguyễn Trãi · Thượng Đình', lat: 20.9964, lng: 105.8091 },
    { street: 'Lê Văn Lương · Nhân Chính', lat: 21.0048, lng: 105.8027 },
    { street: 'Vũ Trọng Phụng · Thanh Xuân Trung', lat: 20.9949, lng: 105.8035 },
  ],
  'Hai Bà Trưng': [
    { street: 'Bạch Mai · Bách Khoa', lat: 21.0029, lng: 105.8498 },
    { street: 'Minh Khai · Vĩnh Tuy', lat: 20.9965, lng: 105.8624 },
    { street: 'Bà Triệu · Lê Đại Hành', lat: 21.0122, lng: 105.8489 },
  ],
  'Hoàn Kiếm': [
    { street: 'Hàng Bài · Tràng Tiền', lat: 21.0238, lng: 105.8529 },
    { street: 'Lý Thường Kiệt · Trần Hưng Đạo', lat: 21.0249, lng: 105.8465 },
  ],
  'Tây Hồ': [
    { street: 'Thụy Khuê · Bưởi', lat: 21.0448, lng: 105.8152 },
    { street: 'Lạc Long Quân · Xuân La', lat: 21.0695, lng: 105.8124 },
  ],
  'Nam Từ Liêm': [
    { street: 'Hàm Nghi · Mỹ Đình', lat: 21.0327, lng: 105.7644 },
    { street: 'Mễ Trì · Trung Văn', lat: 21.0117, lng: 105.7798 },
  ],
  'Hà Đông': [
    { street: 'Quang Trung · Văn Quán', lat: 20.9739, lng: 105.7839 },
    { street: 'Tố Hữu · Mộ Lao', lat: 20.9852, lng: 105.7806 },
  ],
  'Long Biên': [
    { street: 'Nguyễn Văn Cừ · Bồ Đề', lat: 21.0468, lng: 105.8768 },
    { street: 'Ngô Gia Tự · Việt Hưng', lat: 21.0589, lng: 105.9012 },
  ],
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getClassGeoLocation(cls: {
  id: string;
  code: string;
  district: string;
}): { lat: number; lng: number; streetHint: string } {
  const baseDistrict = findHanoiPoint(cls.district);
  const anchors = DISTRICT_STREET_ANCHORS[baseDistrict.id];
  const hash = hashSeed(`${cls.id}:${cls.code}`);
  if (anchors && anchors.length > 0) {
    const anchor = anchors[hash % anchors.length];
    // Deterministic micro-offset (~80-220m) so two classes in the same area never collide on one pixel
    const latJitter = (((hash >> 4) % 19) - 9) * 0.00022;
    const lngJitter = (((hash >> 9) % 19) - 9) * 0.00025;
    return {
      lat: Number((anchor.lat + latJitter).toFixed(5)),
      lng: Number((anchor.lng + lngJitter).toFixed(5)),
      streetHint: anchor.street,
    };
  }
  const latJitter = (((hash >> 4) % 19) - 9) * 0.00045;
  const lngJitter = (((hash >> 9) % 19) - 9) * 0.00045;
  return {
    lat: Number((baseDistrict.lat + latJitter).toFixed(5)),
    lng: Number((baseDistrict.lng + lngJitter).toFixed(5)),
    streetHint: baseDistrict.landmark,
  };
}

export function calculateCoordsCommute(
  origin: { lat: number; lng: number },
  target: { lat: number; lng: number }
): { km: number; minutes: number; band: 'Rất gần' | 'Thuận tiện' | 'Xa hơn' } {
  const straight = haversineKm(origin.lat, origin.lng, target.lat, target.lng);
  const roadKm = Math.max(0.4, Math.round(straight * 1.24 * 10) / 10);
  const minutes = Math.max(3, Math.round((roadKm / 23) * 60));
  const band = roadKm <= 3.5 ? 'Rất gần' : roadKm <= 6.5 ? 'Thuận tiện' : 'Xa hơn';
  return { km: roadKm, minutes, band };
}
