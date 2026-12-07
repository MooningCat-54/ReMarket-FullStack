import {
  addFavoriteProducts,
  getFavoriteProductIds as fetchFavoriteProductIds,
} from '../services/api';

const LEGACY_FAVORITES_KEY = 'remarket_favorites';
const inFlightFavoriteLoads = new Map<number, Promise<number[]>>();

function getLegacyFavoriteProductIds(): number[] {
  const storedValue = localStorage.getItem(LEGACY_FAVORITES_KEY);
  if (!storedValue) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(storedValue);
  } catch {
    throw new Error('Eski favoriler okunamadı. Tarayıcıdaki favori verisi geçersiz.');
  }

  if (!Array.isArray(parsed)) {
    throw new Error('Eski favoriler okunamadı. Tarayıcıdaki favori verisi geçersiz.');
  }

  return [...new Set(parsed.filter(
    (productId): productId is number =>
      typeof productId === 'number' && Number.isSafeInteger(productId) && productId > 0,
  ))];
}

async function loadAndMigrateFavorites(userId: number): Promise<number[]> {
  const favoriteIds = await fetchFavoriteProductIds(userId);
  const legacyIds = getLegacyFavoriteProductIds();
  if (legacyIds.length === 0) return favoriteIds;

  const result = await addFavoriteProducts(userId, legacyIds);
  if (result.ignored_product_ids.length > 0) {
    console.warn('Bazı eski favoriler geçerli bir ilan olmadığı için aktarılmadı:', result.ignored_product_ids);
  }
  localStorage.removeItem(LEGACY_FAVORITES_KEY);
  return result.product_ids;
}

export function getUserFavoriteProductIds(userId: number): Promise<number[]> {
  const existingLoad = inFlightFavoriteLoads.get(userId);
  if (existingLoad) return existingLoad;

  const load = loadAndMigrateFavorites(userId).finally(() => {
    inFlightFavoriteLoads.delete(userId);
  });
  inFlightFavoriteLoads.set(userId, load);
  return load;
}

export function getGuestFavoriteProductIds(): number[] {
  return getLegacyFavoriteProductIds();
}

export function setGuestProductFavorite(productId: number, favorite: boolean): number[] {
  const currentIds = getLegacyFavoriteProductIds();
  const updatedIds = favorite
    ? [...new Set([...currentIds, productId])]
    : currentIds.filter((currentId) => currentId !== productId);
  localStorage.setItem(LEGACY_FAVORITES_KEY, JSON.stringify(updatedIds));
  return updatedIds;
}
