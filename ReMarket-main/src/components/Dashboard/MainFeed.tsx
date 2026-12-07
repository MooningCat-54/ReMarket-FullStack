import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PRODUCT_CATEGORIES, getCategoryLabel } from '../../data/categories';
import {
  CONDITION_FILTER_OPTIONS,
  getProductCondition,
  matchesConditionFilter,
  type ConditionFilter,
} from '../../data/listingCondition';
import type { Product, PurchaseRequest, UserProfile } from '../../services/api';
import type { DashboardView } from './dashboardTypes';
import { ActionBox } from './ActionBox';
import { DashCard } from './DashCard';
import { PurchaseRequestCard } from '../Marketplace/PurchaseRequestCard';
import { useAuth } from '../../auth/useAuth';
import './MainFeed.css';

interface MainFeedProps {
  activeView: DashboardView;
  onViewChange: (view: DashboardView) => void;
  userProducts: Product[];
  purchaseRequests: PurchaseRequest[];
  favoriteProducts: Product[];
  favoritesLoading: boolean;
  favoritesError: string | null;
  pendingFavoriteId: number | null;
  onRemoveFavorite: (productId: number) => void;
  followedProfiles: UserProfile[];
  loading: boolean;
  requestsLoading: boolean;
  requestsError: string | null;
  followingLoading: boolean;
  followingError: string | null;
  error: string | null;
  managementError: string | null;
  pendingProductId: number | null;
  pendingRequestId: number | null;
  onToggleActive: (product: Product) => void;
  onDelete: (product: Product) => void;
  onTogglePurchaseRequest: (request: PurchaseRequest) => void;
}

type ListingFilter = 'all' | 'active' | 'paused';
type ListingContent = 'products' | 'requests';

const DashboardViewTabs: React.FC<{
  activeView: DashboardView;
  onViewChange: (view: DashboardView) => void;
  counts: Record<DashboardView, number>;
}> = ({ activeView, onViewChange, counts }) => {
  const tabs: { id: DashboardView; label: string }[] = [
    { id: 'listings', label: 'İlanlarım' },
    { id: 'favorites', label: 'Favorilerim' },
    { id: 'following', label: 'Takip ettiklerim' },
  ];

  return (
    <div className="main-feed__view-tabs" role="tablist" aria-label="Hesap içerikleri">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          id={`dashboard-tab-${tab.id}`}
          className={`main-feed__view-tab${activeView === tab.id ? ' main-feed__view-tab--active' : ''}`}
          type="button"
          role="tab"
          aria-selected={activeView === tab.id}
          aria-controls="dashboard-view-panel"
          onClick={() => onViewChange(tab.id)}
        >
          {tab.label}<span>{counts[tab.id]}</span>
        </button>
      ))}
    </div>
  );
};

const FollowedProfileCard: React.FC<{ profile: UserProfile }> = ({ profile }) => {
  const displayName = profile.full_name?.trim() || profile.username;
  const username = profile.username;
  const avatarUrl = profile.avatar_url;

  return (
    <article className="main-feed__followed-profile">
      <Link className="main-feed__followed-identity" to={`/profile/${profile.id}`}>
        {avatarUrl ? (
          <img className="main-feed__followed-avatar" src={avatarUrl} alt="" />
        ) : (
          <span className="main-feed__followed-avatar main-feed__followed-avatar--fallback" aria-hidden="true">
            {displayName.slice(0, 1).toLocaleUpperCase('tr-TR')}
          </span>
        )}
        <span className="main-feed__followed-copy">
          <strong>{displayName}</strong>
          <small>@{username}{profile.is_corporate ? ' · Kurumsal mağaza' : ''}</small>
        </span>
      </Link>
      <div className="main-feed__followed-actions">
        <Link className="main-feed__profile-link" to={`/profile/${profile.id}`}>Profili görüntüle</Link>
        <Link className="main-feed__message-link" to={`/messages?recipient=${profile.id}`}>Mesaj gönder</Link>
      </div>
    </article>
  );
};

export const MainFeed: React.FC<MainFeedProps> = ({
  activeView,
  onViewChange,
  userProducts,
  purchaseRequests,
  favoriteProducts,
  favoritesLoading,
  favoritesError,
  pendingFavoriteId,
  onRemoveFavorite,
  followedProfiles,
  loading,
  requestsLoading,
  requestsError,
  followingLoading,
  followingError,
  error,
  managementError,
  pendingProductId,
  pendingRequestId,
  onToggleActive,
  onDelete,
  onTogglePurchaseRequest,
}) => {
  const { user: profile } = useAuth();
  const userName = profile?.full_name?.trim() || profile?.username?.trim() || 'Kullanıcı';
  const [listingFilter, setListingFilter] = useState<ListingFilter>('all');
  const [listingContent, setListingContent] = useState<ListingContent>('products');
  const [favoriteSearch, setFavoriteSearch] = useState('');
  const [favoriteCategory, setFavoriteCategory] = useState('all');
  const [favoriteCondition, setFavoriteCondition] = useState<ConditionFilter>('all');
  const [followingSearch, setFollowingSearch] = useState('');

  const activeListingsCount = userProducts.filter((product) => product.is_active).length;
  const pausedListingsCount = userProducts.length - activeListingsCount;
  const visibleUserProducts = useMemo(() => userProducts.filter((product) => {
    if (listingFilter === 'active') return product.is_active;
    if (listingFilter === 'paused') return !product.is_active;
    return true;
  }), [listingFilter, userProducts]);
  const visibleFavorites = useMemo(() => {
    const query = favoriteSearch.trim().toLocaleLowerCase('tr-TR');
    return favoriteProducts.filter((product) => {
      const matchesSearch = !query
        || `${product.title} ${product.content} ${getCategoryLabel(product.category)}`
          .toLocaleLowerCase('tr-TR').includes(query);
      const matchesCategory = favoriteCategory === 'all' || product.category === favoriteCategory;
      const matchesCondition = matchesConditionFilter(getProductCondition(product), favoriteCondition);
      return matchesSearch && matchesCategory && matchesCondition;
    });
  }, [favoriteCategory, favoriteCondition, favoriteProducts, favoriteSearch]);
  const visibleFollowedProfiles = useMemo(() => {
    const query = followingSearch.trim().toLocaleLowerCase('tr-TR');
    return followedProfiles.filter((followedProfile) =>
      !query || `${followedProfile.full_name} ${followedProfile.username}`
        .toLocaleLowerCase('tr-TR').includes(query),
    );
  }, [followedProfiles, followingSearch]);

  return (
    <main className="main-feed">
      <header className="main-feed__welcome">
        <div>
          <span className="main-feed__eyebrow">Kişisel panelin</span>
          <h1>Hoş geldin, {userName}!</h1>
          <p>İlanlarını, favorilerini ve takip ettiklerini tek yerden yönet.</p>
        </div>
      </header>

      <DashboardViewTabs
        activeView={activeView}
        onViewChange={onViewChange}
        counts={{
          listings: userProducts.length,
          favorites: favoriteProducts.length,
          following: followedProfiles.length,
        }}
      />

      <section
        className="main-feed__view-panel"
        id="dashboard-view-panel"
        role="tabpanel"
        aria-labelledby={`dashboard-tab-${activeView}`}
      >
        {activeView === 'listings' && (
          <>
            <ActionBox />
            <div className="main-feed__subtabs" role="tablist" aria-label="İlan ve alım talebi yönetimi">
              <button
                className={`main-feed__subtab${listingContent === 'products' ? ' main-feed__subtab--active' : ''}`}
                type="button"
                role="tab"
                aria-selected={listingContent === 'products'}
                onClick={() => setListingContent('products')}
              >
                Satış ilanlarım <span>{userProducts.length}</span>
              </button>
              <button
                className={`main-feed__subtab${listingContent === 'requests' ? ' main-feed__subtab--active' : ''}`}
                type="button"
                role="tab"
                aria-selected={listingContent === 'requests'}
                onClick={() => setListingContent('requests')}
              >
                Alım taleplerim <span>{purchaseRequests.length}</span>
              </button>
            </div>
            {listingContent === 'products' ? (
              <section className="main-feed__section" aria-label="Satış ilanlarım">
                <div className="main-feed__section-heading">
                  <div>
                    <span className="main-feed__section-kicker">İlan yönetimi</span>
                    <h2 className="main-feed__title">Satış ilanlarım</h2>
                  </div>
                  <Link className="main-feed__view-all" to="/create">Yeni ilan <span>+</span></Link>
                </div>
                <div className="main-feed__listing-toolbar">
                  <div className="main-feed__listing-filters" role="group" aria-label="İlanları duruma göre filtrele">
                    <button
                      className={`main-feed__listing-filter${listingFilter === 'all' ? ' main-feed__listing-filter--active' : ''}`}
                      type="button"
                      aria-pressed={listingFilter === 'all'}
                      onClick={() => setListingFilter('all')}
                    >
                      Tümü <span>{userProducts.length}</span>
                    </button>
                    <button
                      className={`main-feed__listing-filter${listingFilter === 'active' ? ' main-feed__listing-filter--active' : ''}`}
                      type="button"
                      aria-pressed={listingFilter === 'active'}
                      onClick={() => setListingFilter('active')}
                    >
                      Yayında <span>{activeListingsCount}</span>
                    </button>
                    <button
                      className={`main-feed__listing-filter${listingFilter === 'paused' ? ' main-feed__listing-filter--active' : ''}`}
                      type="button"
                      aria-pressed={listingFilter === 'paused'}
                      onClick={() => setListingFilter('paused')}
                    >
                      Duraklatıldı <span>{pausedListingsCount}</span>
                    </button>
                  </div>
                  <span className="main-feed__listing-summary">
                    {activeListingsCount} yayında · {pausedListingsCount} duraklatıldı
                  </span>
                </div>
                {error && <p className="main-feed__error" role="alert">İlanlar yüklenemedi: {error}</p>}
                {managementError && <p className="main-feed__error" role="alert">{managementError}</p>}
                <div className="main-feed__list">
                  {loading ? (
                    <p className="main-feed__message">İlanların yükleniyor...</p>
                  ) : error ? (
                    <p className="main-feed__message">İlanların şu anda yüklenemedi.</p>
                  ) : visibleUserProducts.length > 0 ? (
                    visibleUserProducts.map((product) => (
                      <DashCard
                        key={product.id}
                        product={product}
                        isOwner
                        actionPending={pendingProductId === product.id}
                        actionsDisabled={pendingProductId !== null}
                        onToggleActive={onToggleActive}
                        onDelete={onDelete}
                      />
                    ))
                  ) : (
                    <div className="main-feed__empty">
                      <strong>
                        {userProducts.length === 0
                          ? 'Henüz bir satış ilanı yok.'
                          : listingFilter === 'active'
                            ? 'Yayında ilan bulunmuyor.'
                            : listingFilter === 'paused'
                              ? 'Duraklatılmış ilan bulunmuyor.'
                              : 'İlan bulunamadı.'}
                      </strong>
                      <p>
                        {userProducts.length === 0
                          ? 'İlk ilanını oluşturarak alıcılarla buluşmaya başla.'
                          : 'Başka bir ilan durumunu görmek için filtreyi değiştirebilirsin.'}
                      </p>
                      {userProducts.length === 0 && (
                        <Link className="main-feed__empty-link" to="/create">İlan oluştur <span>→</span></Link>
                      )}
                    </div>
                  )}
                </div>
              </section>
            ) : (
              <section className="main-feed__section" aria-label="Alım taleplerim">
                <div className="main-feed__section-heading">
                  <div>
                    <span className="main-feed__section-kicker">Satın alma</span>
                    <h2 className="main-feed__title">Alım taleplerim</h2>
                  </div>
                  <Link className="main-feed__view-all" to="/create?type=request">Yeni talep <span>+</span></Link>
                </div>
                {requestsError && <p className="main-feed__error" role="alert">Alım talepleri yüklenemedi: {requestsError}</p>}
                <div className="main-feed__list">
                  {requestsLoading ? (
                    <p className="main-feed__message">Alım taleplerin yükleniyor...</p>
                  ) : requestsError ? (
                    <p className="main-feed__message">Alım taleplerin şu anda yüklenemedi.</p>
                  ) : purchaseRequests.length > 0 ? (
                    purchaseRequests.map((request) => (
                      <div className="main-feed__request-item" key={request.id}>
                        <PurchaseRequestCard request={request} />
                        <div className="main-feed__request-management">
                          <span className={`main-feed__request-status${request.is_active ? '' : ' main-feed__request-status--paused'}`}>
                            {request.is_active ? 'Yayında' : 'Duraklatıldı'}
                          </span>
                          <button
                            className="main-feed__request-toggle"
                            type="button"
                            disabled={pendingRequestId !== null}
                            onClick={() => onTogglePurchaseRequest(request)}
                          >
                            {pendingRequestId === request.id
                              ? 'Güncelleniyor...'
                              : request.is_active ? 'Talebi duraklat' : 'Yeniden yayınla'}
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="main-feed__empty">
                      <strong>Henüz bir alım talebin yok.</strong>
                      <p>Aradığın ürünü paylaşarak satıcıların sana teklif sunmasını sağlayabilirsin.</p>
                      <Link className="main-feed__empty-link" to="/create?type=request">Alım talebi oluştur <span>→</span></Link>
                    </div>
                  )}
                </div>
              </section>
            )}
          </>
        )}

        {activeView === 'favorites' && (
          <section className="main-feed__section" aria-label="Favori ilanlarım">
            <div className="main-feed__section-heading">
              <div>
                <span className="main-feed__section-kicker">Kaydettiklerin</span>
                <h2 className="main-feed__title">Favorilerim <span>({favoriteProducts.length})</span></h2>
              </div>
            </div>
            <div className="main-feed__filter-toolbar">
              <label className="main-feed__search">
                <span className="main-feed__sr-only">Favorilerde ara</span>
                <input
                  type="search"
                  value={favoriteSearch}
                  onChange={(event) => setFavoriteSearch(event.target.value)}
                  placeholder="Favorilerde ara"
                />
              </label>
              <label className="main-feed__select-label">
                <span className="main-feed__sr-only">Kategoriye göre filtrele</span>
                <select value={favoriteCategory} onChange={(event) => setFavoriteCategory(event.target.value)}>
                  <option value="all">Tüm kategoriler</option>
                  {PRODUCT_CATEGORIES.map((category) => (
                    <option key={category.value} value={category.value}>{category.label}</option>
                  ))}
                </select>
              </label>
              <label className="main-feed__select-label">
                <span className="main-feed__sr-only">Ürün durumuna göre filtrele</span>
                <select
                  value={favoriteCondition}
                  onChange={(event) => setFavoriteCondition(event.target.value as ConditionFilter)}
                >
                  {CONDITION_FILTER_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.value === 'all' ? 'Tüm durumlar' : option.label}</option>
                  ))}
                </select>
              </label>
            </div>
            {error && <p className="main-feed__error" role="alert">İlanlar yüklenemedi: {error}</p>}
            {favoritesError && <p className="main-feed__error" role="alert">{favoritesError}</p>}
            <div className="main-feed__list">
              {favoritesLoading ? (
                <p className="main-feed__message">Favorilerin yükleniyor...</p>
              ) : favoritesError ? (
                <p className="main-feed__message">Favorilerin şu anda yüklenemedi.</p>
              ) : loading ? (
                <p className="main-feed__message">Favorilerin yükleniyor...</p>
              ) : error ? (
                <p className="main-feed__message">Favorilerin şu anda yüklenemedi.</p>
              ) : visibleFavorites.length > 0 ? (
                visibleFavorites.map((product) => (
                  <div className="main-feed__favorite-item" key={product.id}>
                    <DashCard product={product} />
                    <button
                      className="main-feed__favorite-remove"
                      type="button"
                      disabled={pendingFavoriteId !== null}
                      onClick={() => onRemoveFavorite(product.id)}
                    >
                      {pendingFavoriteId === product.id ? 'Kaldırılıyor...' : 'Favorilerden çıkar'}
                    </button>
                  </div>
                ))
              ) : (
                <div className="main-feed__empty">
                  <strong>{favoriteProducts.length ? 'Bu filtrelerle eşleşen favori ilan yok.' : 'Henüz favori ürünün yok.'}</strong>
                  <p>{favoriteProducts.length
                    ? 'Filtreleri değiştirerek başka ilanları görüntüleyebilirsin.'
                    : 'Piyasada ilgini çeken ürünleri favorilerine ekleyebilirsin.'}</p>
                  {favoriteProducts.length === 0 && (
                    <Link className="main-feed__empty-link" to="/marketplace">Piyasayı keşfet <span>→</span></Link>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {activeView === 'following' && (
          <section className="main-feed__section" aria-label="Takip ettiğim profiller">
            <div className="main-feed__section-heading">
              <div>
                <span className="main-feed__section-kicker">Profiller</span>
                <h2 className="main-feed__title">Takip ettiklerim <span>({followedProfiles.length})</span></h2>
              </div>
            </div>
            <label className="main-feed__search main-feed__search--profiles">
              <span className="main-feed__sr-only">Takip edilen profillerde ara</span>
              <input
                type="search"
                value={followingSearch}
                onChange={(event) => setFollowingSearch(event.target.value)}
                placeholder="İsim veya kullanıcı adına göre ara"
              />
            </label>
            {followingError && <p className="main-feed__error" role="alert">{followingError}</p>}
            <div className="main-feed__followed-list">
              {followingLoading ? (
                <p className="main-feed__message">Takip ettiklerin yükleniyor...</p>
              ) : followingError ? (
                <p className="main-feed__message">Takip ettiklerin şu anda yüklenemedi.</p>
              ) : visibleFollowedProfiles.length > 0 ? (
                visibleFollowedProfiles.map((followedProfile) => (
                  <FollowedProfileCard key={followedProfile.id} profile={followedProfile} />
                ))
              ) : (
                <div className="main-feed__empty">
                  <strong>{followedProfiles.length ? 'Bu aramayla eşleşen profil yok.' : 'Henüz takip ettiğin profil yok.'}</strong>
                  <p>{followedProfiles.length
                    ? 'Başka bir isim veya kullanıcı adıyla aramayı dene.'
                    : 'İlgini çeken satıcıları ve mağazaları profillerinden takip edebilirsin.'}</p>
                  {followedProfiles.length === 0 && (
                    <Link className="main-feed__empty-link" to="/marketplace">İlanları keşfet <span>→</span></Link>
                  )}
                </div>
              )}
            </div>
          </section>
        )}
      </section>
    </main>
  );
};
