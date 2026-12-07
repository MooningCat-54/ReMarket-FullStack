import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DemandCard } from '../../components/Marketplace/DemandCard';
import { Filterbar } from '../../components/Marketplace/Filterbar';
import { PurchaseRequestCard } from '../../components/Marketplace/PurchaseRequestCard';
import { Select } from '../../components/ui/Select';
import { getCategorySpecifications, PRODUCT_CATEGORIES } from '../../data/categories';
import {
  CONDITION_FILTER_OPTIONS,
  getProductCondition,
  matchesConditionFilter,
} from '../../data/listingCondition';
import { parseListingContent } from '../../data/listingContent';
import {
  getProducts,
  getPurchaseRequests,
  type Product,
  type PurchaseRequest,
} from '../../services/api';
import { FilterModal, type MarketplaceFilters } from './FilterModal';
import './Marketplace.css';

type SortOrder = 'newest' | 'price-low' | 'price-high';

const EMPTY_FILTERS: MarketplaceFilters = {
  category: '',
  minPrice: '',
  maxPrice: '',
  condition: 'all',
  specifications: {}
};

const SORT_OPTIONS = [
  { value: 'newest', label: 'En Yeniler' },
  { value: 'price-low', label: 'Fiyat: Artan' },
  { value: 'price-high', label: 'Fiyat: Azalan' }
];

export const Marketplace: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [purchaseRequests, setPurchaseRequests] = useState<PurchaseRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [filters, setFilters] = useState<MarketplaceFilters>(EMPTY_FILTERS);
  const [requestCategory, setRequestCategory] = useState('');
  const marketplaceMode = searchParams.get('type') === 'requests' ? 'requests' : 'products';
  const search = searchParams.get('q') || '';

  useEffect(() => {
    const fetchMarketData = async () => {
      try {
        const data = await getProducts();
        setProducts(data);
      } catch (fetchError) {
        console.error('Market verileri çekilirken hata oluştu:', fetchError);
        setError(fetchError instanceof Error ? fetchError.message : 'İlanlar yüklenemedi.');
      } finally {
        setLoading(false);
      }
    };

    void fetchMarketData();
  }, []);

  useEffect(() => {
    const fetchPurchaseRequests = async () => {
      try {
        setPurchaseRequests(await getPurchaseRequests());
      } catch (fetchError) {
        console.error('Alım talepleri yüklenirken hata oluştu:', fetchError);
        setRequestsError(fetchError instanceof Error ? fetchError.message : 'Alım talepleri yüklenemedi.');
      } finally {
        setRequestsLoading(false);
      }
    };

    void fetchPurchaseRequests();
  }, []);

  const categories = useMemo(() => [
    ...PRODUCT_CATEGORIES.map(({ value }) => value),
    ...new Set([
      ...products.map((product) => product.category),
      ...purchaseRequests.map((request) => request.category),
    ]
      .filter((category) => Boolean(category)
        && !PRODUCT_CATEGORIES.some((knownCategory) => knownCategory.value === category)))
  ], [products, purchaseRequests]);

  const   visibleProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase('tr-TR');
    const minimumPrice = filters.minPrice === '' ? null : Number(filters.minPrice);
    const maximumPrice = filters.maxPrice === '' ? null : Number(filters.maxPrice);

    const filtered = products.filter((product) => {
      if (!product.is_active) return false;
      const matchesSearch = !normalizedSearch
        || `${product.title} ${product.content} ${product.category}`.toLocaleLowerCase('tr-TR').includes(normalizedSearch);
      const matchesCategory = !filters.category || product.category === filters.category;
      const matchesMinimum = minimumPrice === null || product.start_price >= minimumPrice;
      const matchesMaximum = maximumPrice === null || product.start_price <= maximumPrice;
      const matchesCondition = matchesConditionFilter(getProductCondition(product), filters.condition);
      const listingDetails = parseListingContent(product.content).details;
      const listingSpecifications = new Map(
        listingDetails.map((detail) => {
          const separatorIndex = detail.indexOf(':');
          return separatorIndex === -1
            ? [detail, '']
            : [detail.slice(0, separatorIndex).trim(), detail.slice(separatorIndex + 1).trim()];
        })
      );
      const categoryFields = getCategorySpecifications(filters.category);
      const matchesSpecifications = Object.entries(filters.specifications).every(([name, filterValue]) => {
        if (!filterValue.trim()) return true;
        const field = categoryFields.find((item) => item.name === name);
        if (!field) return true;

        const listingValue = listingSpecifications.get(field.label);
        if (!listingValue) return false;

        return field.type === 'select'
          ? listingValue.toLocaleLowerCase('tr-TR') === filterValue.trim().toLocaleLowerCase('tr-TR')
          : listingValue.toLocaleLowerCase('tr-TR').includes(filterValue.trim().toLocaleLowerCase('tr-TR'));
      });

      return matchesSearch && matchesCategory && matchesMinimum && matchesMaximum
        && matchesCondition && matchesSpecifications;
    });

    return filtered.sort((first, second) => {
      if (sortOrder === 'price-low') return first.start_price - second.start_price;
      if (sortOrder === 'price-high') return second.start_price - first.start_price;
      return new Date(second.start_date).getTime() - new Date(first.start_date).getTime();
    });
  }, [filters, products, search, sortOrder]);

  const visibleRequests = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase('tr-TR');
    return purchaseRequests
      .filter((request) => request.is_active)
      .filter((request) => !requestCategory || request.category === requestCategory)
      .filter((request) => !normalizedSearch
        || `${request.title} ${request.content} ${request.category}`.toLocaleLowerCase('tr-TR').includes(normalizedSearch))
      .sort((first, second) => Date.parse(second.start_date) - Date.parse(first.start_date));
  }, [purchaseRequests, requestCategory, search]);

  const activeFilterCount = Number(Boolean(filters.category))
    + Number(filters.minPrice !== '')
    + Number(filters.maxPrice !== '')
    + Number(filters.condition !== 'all')
    + Object.values(filters.specifications).filter(Boolean).length;

  const clearFilters = () => setFilters(EMPTY_FILTERS);
  const updateSearch = (value: string) => {
    const nextParams = new URLSearchParams(searchParams);
    if (value) nextParams.set('q', value);
    else nextParams.delete('q');
    setSearchParams(nextParams, { replace: true });
  };
  const setMarketplaceMode = (mode: 'products' | 'requests') => {
    const nextParams = new URLSearchParams(searchParams);
    if (mode === 'requests') nextParams.set('type', 'requests');
    else nextParams.delete('type');
    setSearchParams(nextParams, { replace: true });
  };

  return (
    <div className="marketplace-fluid">
      <div className="bg-glow bg-glow-top-left" aria-hidden="true"></div>

      {isFilterModalOpen && marketplaceMode === 'products' && (
        <FilterModal
          categories={categories}
          initialFilters={filters}
          onClose={() => setIsFilterModalOpen(false)}
          onApply={setFilters}
        />
      )}

      <div className="marketplace-container">
        {marketplaceMode === 'products' && (
          <Filterbar
            filters={filters}
            activeFilterCount={activeFilterCount}
            open={() => setIsFilterModalOpen(true)}
            onRemoveCategory={() => setFilters((current) => ({ ...current, category: '', specifications: {} }))}
            onRemoveMinimum={() => setFilters((current) => ({ ...current, minPrice: '' }))}
            onRemoveMaximum={() => setFilters((current) => ({ ...current, maxPrice: '' }))}
            onRemoveCondition={() => setFilters((current) => ({ ...current, condition: 'all' }))}
            onRemoveSpecification={(name) => setFilters((current) => ({
              ...current,
              specifications: { ...current.specifications, [name]: '' }
            }))}
            onClear={clearFilters}
          />
        )}

        <main className={`feed-area${marketplaceMode === 'requests' ? ' feed-area--requests' : ''}`}>
          <header className="marketplace-heading">
            <div>
              <span className="marketplace-heading__eyebrow">ReMarket Piyasası</span>
              <h1 className="marketplace-heading__title">
                {marketplaceMode === 'products' ? 'Donanımını bul, piyasayı yakala.' : 'Aranan ürünleri keşfet.'}
              </h1>
              <p className="marketplace-heading__description">
                {marketplaceMode === 'products'
                  ? 'Satılık sıfır ve ikinci el donanım ilanlarını keşfet, fiyatları karşılaştır.'
                  : 'Bireysel ve kurumsal alıcıların ihtiyaçlarını gör, uygun ürünün için teklif sun.'}
              </p>
            </div>
          </header>

          <div className="marketplace-modes" role="tablist" aria-label="Piyasa türü">
            <button
              className={`marketplace-modes__tab${marketplaceMode === 'products' ? ' marketplace-modes__tab--active' : ''}`}
              type="button"
              role="tab"
              aria-selected={marketplaceMode === 'products'}
              onClick={() => setMarketplaceMode('products')}
            >
              Satılık ürünler
            </button>
            <button
              className={`marketplace-modes__tab${marketplaceMode === 'requests' ? ' marketplace-modes__tab--active' : ''}`}
              type="button"
              role="tab"
              aria-selected={marketplaceMode === 'requests'}
              onClick={() => setMarketplaceMode('requests')}
            >
              Alım talepleri
            </button>
          </div>

          {marketplaceMode === 'requests' ? (
            <div className="marketplace-request-results">
              <div className="feed-header">
                <h2 className="feed-header__title">Açık talepler <span>({visibleRequests.length} sonuç)</span></h2>
                <Select
                  className="marketplace__sort-select"
                  value={requestCategory}
                  onChange={(event) => setRequestCategory(event.target.value)}
                  aria-label="Talep kategorisi"
                  options={[
                    { value: '', label: 'Tüm kategoriler' },
                    ...categories.map((category) => ({
                      value: category,
                      label: PRODUCT_CATEGORIES.find((item) => item.value === category)?.label ?? category,
                    })),
                  ]}
                />
              </div>

              <label className="marketplace-search">
                <span className="marketplace-search__icon" aria-hidden="true">⌕</span>
                <input
                  className="marketplace-search__input"
                  type="search"
                  value={search}
                  onChange={(event) => updateSearch(event.target.value)}
                  placeholder="Aranan ürün, kategori veya özellik ara"
                  aria-label="Alım taleplerinde ara"
                />
                {search && (
                  <button className="marketplace-search__clear" type="button" onClick={() => updateSearch('')}>
                    Temizle
                  </button>
                )}
              </label>

              <div className="demand-list">
                {requestsLoading ? (
                  <p className="marketplace-state">Alım talepleri yükleniyor...</p>
                ) : requestsError ? (
                  <div className="marketplace-state marketplace-state--error" role="alert">
                    <strong>Alım talepleri yüklenemedi.</strong>
                    <span>{requestsError}</span>
                  </div>
                ) : visibleRequests.length > 0 ? (
                  visibleRequests.map((request) => <PurchaseRequestCard key={request.id} request={request} />)
                ) : (
                  <div className="marketplace-state">
                    <strong>Bu aramayla eşleşen açık talep yok.</strong>
                    <span>Filtreyi değiştirebilir veya yeni bir talep oluşturabilirsin.</span>
                    <Link className="marketplace-request-results__create" to="/create?type=request">
                      Alım talebi oluştur <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                )}
              </div>
            </div>
          ) : (
          <>
          <div className="feed-header">
            <h2 className="feed-header__title">
              Aktif İlanlar <span>({visibleProducts.length} sonuç)</span>
            </h2>
            <Select
              className="marketplace__sort-select"
              options={SORT_OPTIONS}
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value as SortOrder)}
              aria-label="Sıralama ölçütü"
            />
          </div>

          <label className="marketplace-search">
            <span className="marketplace-search__icon" aria-hidden="true">⌕</span>
            <input
              className="marketplace-search__input"
              type="search"
              value={search}
              onChange={(event) => updateSearch(event.target.value)}
              placeholder="Ürün, kategori veya özellik ara"
              aria-label="Piyasada ara"
            />
            {search && (
              <button
                className="marketplace-search__clear"
                type="button"
                onClick={() => updateSearch('')}
                aria-label="Aramayı temizle"
              >
                Temizle
              </button>
            )}
          </label>

          <div className="marketplace-condition">
            <span className="marketplace-condition__label">Ürün durumu</span>
            <div className="marketplace-condition__options" role="group" aria-label="Ürün durumuna göre filtrele">
              {CONDITION_FILTER_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  className={`marketplace-condition__option${filters.condition === option.value ? ' marketplace-condition__option--active' : ''}`}
                  type="button"
                  aria-pressed={filters.condition === option.value}
                  onClick={() => setFilters((current) => ({
                    ...current,
                    condition: option.value,
                  }))}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="demand-list">
            {loading ? (
              <p className="marketplace-state">İlanlar yükleniyor...</p>
            ) : error ? (
              <div className="marketplace-state marketplace-state--error" role="alert">
                <strong>İlanlar yüklenemedi.</strong>
                <span>{error}</span>
              </div>
            ) : visibleProducts.length > 0 ? (
              visibleProducts.map((product) => (
                <DemandCard key={product.id} product={product} />
              ))
            ) : (
              <div className="marketplace-state">
                <strong>Aramana uygun ilan bulamadık.</strong>
                <span>Arama kelimelerini veya filtrelerini değiştirmeyi dene.</span>
                {(search || activeFilterCount > 0) && (
                  <button
                    className="marketplace-state__reset"
                    type="button"
                    onClick={() => {
                      updateSearch('');
                      clearFilters();
                    }}
                  >
                    Aramayı ve filtreleri temizle
                  </button>
                )}
              </div>
            )}
          </div>
          </>
          )}
        </main>
      </div>
    </div>
  );
};
