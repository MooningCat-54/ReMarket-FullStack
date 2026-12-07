import React from 'react';
import type { UserProfile } from '../../services/api';
import { useAuth } from '../../auth/useAuth';
import { useProfileRating } from './useProfileRating';
import './StoreInformation.css';

interface Props {
  profile: UserProfile;
}

const EMPTY_RATING = { average: 0, count: 0, user_rating: null };

export const StoreInformation: React.FC<Props> = ({ profile }) => {
  const { user } = useAuth();
  const raterId = user?.id;
  const {
    summary: loadedSummary,
    loading,
    error,
    selectedRating,
    setSelectedRating,
    saving,
    success,
    submitRating,
  } = useProfileRating(profile.id, raterId);
  const summary = loadedSummary ?? EMPTY_RATING;
  const canRate = raterId !== undefined && raterId !== profile.id;
  const filledStars = Math.round(summary.average);

  const ratingForm = canRate && !loading ? (
    <form className="store-information__form" onSubmit={(event) => {
      event.preventDefault();
      void submitRating();
    }}>
      <fieldset disabled={saving}>
        <legend>{summary.user_rating ? 'Puanını güncelle' : 'Puan ver'}</legend>
        <div className="store-information__rating-options" role="group" aria-label="1 ile 5 arasında yıldız seç">
          {Array.from({ length: 5 }, (_, index) => {
            const value = index + 1;
            return (
              <button
                key={value}
                className={`store-information__star-button${value <= selectedRating ? ' store-information__star-button--selected' : ''}`}
                type="button"
                aria-label={`${value} yıldız`}
                aria-pressed={selectedRating === value}
                onClick={() => setSelectedRating(value)}
              >
                ★
              </button>
            );
          })}
        </div>
      </fieldset>
      <button className="store-information__submit" type="submit" disabled={saving || selectedRating < 1}>
        {saving ? 'Kaydediliyor...' : 'Gönder'}
      </button>
    </form>
  ) : null;

  return (
    <div className="store-information">
      {profile.is_corporate && (
        <section className="store-information__card store-information__address" aria-label="Mağaza adresi">
          <span className="store-information__eyebrow">Kurumsal mağaza</span>
          <h2>Adres</h2>
          <p>{profile.store_address?.trim() || 'Mağaza adresi henüz eklenmemiş.'}</p>
        </section>
      )}

      {(profile.is_corporate || canRate || !raterId) && (
        <section
          className="store-information__card store-information__rating"
          aria-label={profile.is_corporate ? 'Mağaza puanlaması' : 'Kullanıcı puanlaması'}
        >
          <span className="store-information__eyebrow">
            {profile.is_corporate ? 'Müşteri değerlendirmesi' : 'Satıcı değerlendirmesi'}
          </span>
          <h2>
            {profile.is_corporate
              ? 'Mağaza puanı'
              : summary.user_rating ? 'Puanını güncelle' : 'Satıcıyı değerlendir'}
          </h2>
          <div className="store-information__summary">
            <span className="store-information__stars" aria-label={`${summary.average.toFixed(1)} / 5 yıldız`}>
              {Array.from({ length: 5 }, (_, index) => (
                <span key={index} aria-hidden="true">{index < filledStars ? '★' : '☆'}</span>
              ))}
            </span>
            <strong>{summary.count ? summary.average.toFixed(1) : '—'}</strong>
            <small>{summary.count} puan</small>
          </div>
          {loading && <p className="store-information__hint" role="status">Puanlar yükleniyor...</p>}
          {error && <p className="store-information__error" role="alert">{error}</p>}
          {ratingForm}
          {!raterId && <p className="store-information__hint">Puan vermek için giriş yapmalısın.</p>}
          {success && <p className="store-information__success" role="status">{success}</p>}
        </section>
      )}
    </div>
  );
};
