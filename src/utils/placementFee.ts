import { formatVnd } from './format';

export const MIN_PLACEMENT_FEE_RATE = 0.3;
export const MAX_PLACEMENT_FEE_RATE = 0.35;

export function formatPlacementRate(rate = MIN_PLACEMENT_FEE_RATE): string {
  return new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 2 }).format(rate);
}

export function describePlacementFee(config: { placementFee: number; placementFeeRate?: number }): string {
  return `${formatPlacementRate(config.placementFeeRate)} học phí tháng đầu, tối thiểu ${formatVnd(config.placementFee)}`;
}
