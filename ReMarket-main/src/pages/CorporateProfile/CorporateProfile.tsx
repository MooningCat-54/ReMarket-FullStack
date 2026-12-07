import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { ProfileListingCard } from '../../components/Profile/ProfileListingCard';
import { ProfileStatBox } from '../../components/Profile/ProfileStatBox';
import { ProfileTabs } from '../../components/Profile/ProfileTabs';
import { StoreInformation } from '../../components/Profile/StoreInformation';
import { ProfileFollowButton } from '../../components/Profile/ProfileFollowButton';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import {
  getProfileRating,
  type Product,
  type StoreRatingSummary,
  type UserProfile,
} from '../../services/api';
import './CorporateProfile.css';

interface Props {
  profile: UserProfile;
  products: Product[];
}

export const CorporateProfile: React.FC<Props> = ({ profile, products }) => {
  const [activeTab, setActiveTab] = useState('vitrin');
  const [rating, setRating] = useState<StoreRatingSummary | null>(null);
  const { user } = useAuth();
  const isOwnStore = user?.id === profile.id;
  const availableStock = products.reduce((total, product) => total + Math.max(product.stock_count, 0), 0);
  const tabs = [
    { id: 'vitrin', label: 'Vitrin ilanları' },
    { id: 'hakkinda', label: 'Mağaza hakkında' },
    { id: 'yorumlar', label: 'Değerlendirmeler' },
  ];

  useEffect(() => {
    let active = true;
    getProfileRating(profile.id)
      .then((result) => {
        if (active) setRating(result);
      })
      .catch((error: unknown) => {
        if (active) {
          console.error('Profil puanı yüklenemedi:', error);
        }
      });

    return () => {
      active = false;
    };
  }, [profile.id]);

  const roundedRating = Math.round(rating?.average ?? 0);

  return (
    <main className="corp-profile">
      <section className="corp-profile__banner" aria-label="Mağaza kapağı">
        {profile.banner_url ? (
          <img className="corp-profile__banner-image" src={profile.banner_url} alt="" />
        ) : (
          <div className="corp-profile__banner-fallback">
            <span>Kurumsal mağaza vitrini</span>
          </div>
        )}
      </section>

      <header className="corp-profile__header">
        <div className="corp-profile__avatar-wrapper">
          <Avatar
            src={profile.avatar_url || undefined}
            alt={profile.full_name}
            size="lg"
            fallback={profile.full_name ? profile.full_name.slice(0, 2).toUpperCase() : 'RM'}
          />
        </div>
        <div className="corp-profile__info">
          <span className="corp-profile__eyebrow">Kurumsal mağaza</span>
          <h1 className="corp-profile__name">
            {profile.full_name}
            <Badge variant="info">Kurumsal</Badge>
          </h1>
          <p className="corp-profile__meta">
            @{profile.username} · {profile.bio || 'ReMarket kurumsal satıcısı'}
          </p>
          <div className="corp-profile__rating-summary" aria-label="Mağaza puan özeti">
            <span className="corp-profile__rating-stars" aria-label={`${(rating?.average ?? 0).toFixed(1)} / 5 yıldız`}>
              {Array.from({ length: 5 }, (_, index) => (
                <span key={index} aria-hidden="true">{index < roundedRating ? '★' : '☆'}</span>
              ))}
            </span>
            <strong>{rating?.count ? rating.average.toFixed(1) : '—'}</strong>
            <span>{rating?.count ?? 0} puan</span>
          </div>
        </div>
        <div className="corp-profile__actions">
          {isOwnStore ? (
            <Link className="corp-profile__manage-link" to="/store-management">
              Mağazayı yönet <span aria-hidden="true">→</span>
            </Link>
          ) : (
            <>
              <Link className="corp-profile__message-link" to={`/messages?recipient=${profile.id}`}>
                Mesaj gönder
              </Link>
              <ProfileFollowButton
                profileId={profile.id}
                buttonClassName="corp-profile__follow-button"
                followingClassName="corp-profile__follow-button--following"
                errorClassName="corp-profile__follow-error"
              />
            </>
          )}
        </div>
      </header>

      <section className="corp-profile__stats" aria-label="Mağaza özeti">
        <ProfileStatBox label="Aktif ilan" value={products.length} highlight />
        <ProfileStatBox label="Yayındaki stok" value={availableStock} />
        <ProfileStatBox
          label="Üyelik yılı"
          value={profile.created_at ? new Date(profile.created_at).getFullYear() : '—'}
        />
        <ProfileStatBox label="Hesap türü" value="Kurumsal" />
      </section>

      <section className="corp-profile__content">
        <div className="corp-profile__tabs">
          <ProfileTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />
        </div>

        <div className="corp-profile__layout">
          <div className="corp-profile__tab-body">
            {activeTab === 'vitrin' && (
              <>
                <div className="corp-profile__section-heading">
                  <div>
                    <span className="corp-profile__section-kicker">Mağaza vitrini</span>
                    <h2>Öne çıkan ilanlar</h2>
                  </div>
                  <span className="corp-profile__result-count">{products.length} ürün</span>
                </div>
                <div className="corp-profile__grid">
                  {products.length > 0 ? products.map((product) => (
                    <ProfileListingCard key={product.id} listing={product} />
                  )) : (
                    <p className="corp-profile__empty">Bu mağazaya ait aktif ilan bulunmuyor.</p>
                  )}
                </div>
              </>
            )}
            {activeTab === 'hakkinda' && (
              <div className="corp-profile__panel">
                <span className="corp-profile__section-kicker">Mağaza bilgileri</span>
                <h2>Mağaza hakkında</h2>
                <p>{profile.bio || 'Bu mağaza henüz açıklama eklememiş.'}</p>
                {isOwnStore && (
                  <Link className="corp-profile__panel-link" to="/store-management">
                    Mağaza bilgilerini düzenle <span aria-hidden="true">→</span>
                  </Link>
                )}
              </div>
            )}
            {activeTab === 'yorumlar' && (
              <div className="corp-profile__panel">
                <span className="corp-profile__section-kicker">Müşteri deneyimi</span>
                <h2>Mağaza değerlendirmeleri</h2>
                <p>Mağazaya verilen yıldız puanları ve ortalaması sağ tarafta görüntülenir.</p>
              </div>
            )}
          </div>

          <aside className="corp-profile__sidebar" aria-label="Mağaza bilgileri">
            <StoreInformation profile={profile} />
            <div className="corp-profile__service-card">
              <span className="corp-profile__service-icon" aria-hidden="true">▦</span>
              <div>
                <strong>Mağaza vitrini</strong>
                <p>{products.length} aktif ilan</p>
              </div>
            </div>
            {!isOwnStore && (
              <div className="corp-profile__service-card">
                <span className="corp-profile__service-icon" aria-hidden="true">✉</span>
                <div>
                  <strong>Mağazaya ulaş</strong>
                  <p>İlan hakkında mesaj gönder</p>
                </div>
                <Link className="corp-profile__service-link" to={`/messages?recipient=${profile.id}`}>
                  Mesaj gönder
                </Link>
              </div>
            )}
          </aside>
        </div>
      </section>
    </main>
  );
};
