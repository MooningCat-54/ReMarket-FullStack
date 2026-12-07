import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { InvidualHeader } from '../../components/Profile/InvidualHeader';
import { ProfileListingCard } from '../../components/Profile/ProfileListingCard';
import { ProfileStatBox } from '../../components/Profile/ProfileStatBox';
import { ProfileTabs } from '../../components/Profile/ProfileTabs';
import {
  getProducts,
  getUserProfile,
  type Product,
  type StoreRatingSummary,
  type UserProfile as UserProfileType,
} from '../../services/api';
import { CorporateProfile } from '../CorporateProfile/CorporateProfile';
import './UserProfile.css';

export const UserProfile: React.FC = () => {
  const { userId: routeUserId } = useParams<{ userId: string }>();
  const { user: authUser, status: authStatus } = useAuth();
  const authUserId = authUser?.id ?? null;
  const [activeTab, setActiveTab] = useState('active');
  const [profile, setProfile] = useState<UserProfileType | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ratingSummary, setRatingSummary] = useState<StoreRatingSummary | null>(null);
  const [ratingLoading, setRatingLoading] = useState(true);
  const [ratingError, setRatingError] = useState<string | null>(null);

  const handleRatingSummaryChange = useCallback((
    summary: StoreRatingSummary | null,
    summaryError?: string,
  ) => {
    setRatingSummary(summary);
    setRatingLoading(summary === null && !summaryError);
    setRatingError(summaryError ?? null);
  }, []);

  useEffect(() => {
    const fetchUserData = async () => {
      setLoading(true);
      setError(null);
      setProfile(null);
      try {
        const targetUserId = routeUserId === undefined || routeUserId === 'bireysel'
          ? (authUserId ?? NaN)
          : /^\d+$/.test(routeUserId) ? Number(routeUserId) : NaN;

        if (!Number.isInteger(targetUserId) || targetUserId < 1) {
          setError(routeUserId === undefined || routeUserId === 'bireysel'
            ? 'Profilini görmek için giriş yapın.'
            : 'Geçersiz profil bağlantısı.');
          return;
        }

        const [profileData, productsData] = await Promise.all([
          getUserProfile(targetUserId),
          getProducts()
        ]);

        setProfile(profileData);

        const userProducts = productsData.filter(
          (item) => item.user_id === profileData.id && item.is_active
        );
        setProducts(userProducts);
      } catch (profileError) {
        console.error('Profil verileri çekilirken hata oluştu:', profileError);
        setError(profileError instanceof Error ? profileError.message : 'Profil yüklenirken bir hata oluştu.');
      } finally {
        setLoading(false);
      }
    };

    if (authStatus === 'loading') return;
    void fetchUserData();
  }, [routeUserId, authUserId, authStatus]);

  const tabs = [
    { id: 'active', label: 'Aktif ilanlar' },
    { id: 'sold', label: 'Geçmiş işlemler' }
  ];

  if (loading) return <div className="user-profile__loading">Profil yükleniyor...</div>;
  if (error || !profile) return <div className="user-profile__error">{error || 'Kullanıcı bulunamadı.'}</div>;
  if (profile.is_corporate) {
    return <CorporateProfile profile={profile} products={products} />;
  }

  return (
    <main className="user-profile user-profile--individual">
      <InvidualHeader profile={profile} onRatingSummaryChange={handleRatingSummaryChange} />
      <section className="user-profile__stats">
        <ProfileStatBox label="Aktif ilan" value={products.length} highlight />
        <ProfileStatBox
          label="Satıcı puanı"
          value={(
            <span
              className="user-profile__rating-stat"
              aria-label={ratingSummary
                ? `${ratingSummary.average.toFixed(1)} yıldız, ${ratingSummary.count} değerlendirme`
                : ratingError ? 'Puan bilgisi yüklenemedi' : 'Puan bilgisi yükleniyor'}
            >
              <span className="user-profile__rating-stat-main">
                <span className="user-profile__rating-stat-stars" aria-hidden="true">
                  {Array.from({ length: 5 }, (_, index) => (
                    <span key={index}>
                      {ratingSummary && index < Math.round(ratingSummary.average) ? '★' : '☆'}
                    </span>
                  ))}
                </span>
                <strong>{ratingSummary?.count ? ratingSummary.average.toFixed(1) : '—'}</strong>
              </span>
              <small>
                {ratingError
                  ? 'Puan yüklenemedi'
                  : ratingLoading ? 'Yükleniyor...' : `${ratingSummary?.count ?? 0} değerlendirme`}
              </small>
            </span>
          )}
        />
        <ProfileStatBox
          label="Üyelik yılı"
          value={profile.created_at ? new Date(profile.created_at).getFullYear() : '—'}
        />
        <ProfileStatBox label="Hesap türü" value="Bireysel" />
      </section>

      <section className="user-profile__content">
        <header className="user-profile__content-header">
          <div>
            <span className="user-profile__section-eyebrow">Profil vitrini</span>
            <h2 className="user-profile__section-title">İlanlar ve işlemler</h2>
          </div>
          <span className="user-profile__listing-count">{products.length} aktif ilan</span>
        </header>

        <div className="user-profile__tabs">
          <ProfileTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />
        </div>
        
        <div className="user-profile__tab-body">
          {activeTab === 'active' && (
            <div className="user-profile__grid">
              {products.length > 0 ? (
                products.map((product) => (
                  <ProfileListingCard key={product.id} listing={product} />
                ))
              ) : (
                <div className="user-profile__empty">
                  <span className="user-profile__empty-icon" aria-hidden="true">⌁</span>
                  <strong>Henüz aktif ilan yok</strong>
                  <p>İlk ilanını oluşturarak ReMarket’te alım satıma başlayabilirsin.</p>
                  {authUserId === profile.id && (
                    <Link className="user-profile__empty-action" to="/create">İlan oluştur <span>→</span></Link>
                  )}
                </div>
              )}
            </div>
          )}
          {activeTab === 'sold' && (
            <div className="user-profile__empty">
              <span className="user-profile__empty-icon" aria-hidden="true">↗</span>
              <strong>Geçmiş işlem bilgisi henüz yok</strong>
              <p>Satış ve mezat geçmişin işlemler tamamlandıkça burada görünür.</p>
            </div>
          )}
        </div>
      </section>

    </main>
  );
};