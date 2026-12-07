import type { Product } from '../services/api';
import { parseListingContent } from './listingContent';

export type ProductCondition = 'new' | 'used_good' | 'used_fair';
export type ConditionFilter = 'all' | 'new' | 'used';

export const CONDITION_UNSPECIFIED_LABEL = 'Durumu belirtilmemiş';

export const CONDITION_FILTER_OPTIONS: { value: ConditionFilter; label: string }[] = [
  { value: 'all', label: 'Tümü' },
  { value: 'new', label: 'Sıfır' },
  { value: 'used', label: 'İkinci el' },
];

const CONDITION_LABELS: Record<ProductCondition, string> = {
  new: 'Sıfır · Kapalı kutu',
  used_good: 'İkinci el · Sorunsuz',
  used_fair: 'İkinci el · Kusurlu',
};

const LEGACY_CONDITION_LABELS: Record<string, ProductCondition> = {
  'Sıfır / Kapalı Kutu': 'new',
  'İkinci El (Sorunsuz)': 'used_good',
  'İkinci El (Kusurlu / Kozmetik çizikli)': 'used_fair',
};

export function getProductCondition(product: Pick<Product, 'condition' | 'content'>): ProductCondition | null {
  if (product.condition === 'new' || product.condition === 'used_good' || product.condition === 'used_fair') {
    return product.condition;
  }

  const legacyDetail = parseListingContent(product.content).details
    .find((detail) => detail.startsWith('Ürün durumu:'));
  if (!legacyDetail) return null;

  return LEGACY_CONDITION_LABELS[legacyDetail.slice('Ürün durumu:'.length).trim()] ?? null;
}

export function getProductConditionLabel(condition: ProductCondition): string {
  return CONDITION_LABELS[condition];
}

export function matchesConditionFilter(condition: ProductCondition | null, filter: ConditionFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'new') return condition === 'new';
  return condition === 'used_good' || condition === 'used_fair';
}
