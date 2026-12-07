import React, { useState } from 'react';
import { Avatar } from '../ui/Avatar';
import type { Bid } from '../../services/api';
import { Link } from 'react-router-dom';
import { usePublicProfile } from '../Profile/usePublicProfile';
import './BidCard.css';

interface BidProps {
  bid: Bid;
  timeAgo: string;
  isHighest?: boolean;
  isOwner?: boolean;
  auctionOpen?: boolean;
  accepting?: boolean;
  onAccept?: (bid: Bid) => void;
}

export const BidCard: React.FC<BidProps> = ({
  bid,
  timeAgo,
  isHighest = false,
  isOwner = false,
  auctionOpen = false,
  accepting = false,
  onAccept,
}) => {
  const [confirming, setConfirming] = useState(false);
  const { profile, error } = usePublicProfile(bid.user_id);
  const bidderName = profile?.full_name?.trim() || profile?.username?.trim()
    || (error ? 'Profil yüklenemedi' : 'Profil yükleniyor…');
  const isAccepted = bid.status === 'accepted';
  const isNotSelected = bid.status === 'not_selected';
  const canAccept = isOwner && auctionOpen && !isAccepted && !isNotSelected;

  return (
  <article className={`bid-card${isHighest ? ' bid-card--highest' : ''}${isAccepted ? ' bid-card--accepted' : ''}${isNotSelected ? ' bid-card--not-selected' : ''}`}>
    <header className="bid-card__header">
      <div className="bid-card__user-info">
        <Avatar size="sm" fallback={bidderName.substring(0, 1)} />
        <div className="bid-card__identity">
          <h3 className="bid-card__name">
            <Link to={`/profile/${bid.user_id}`} title={error || undefined}>{bidderName}</Link>
          </h3>
          <time className="bid-card__time">{timeAgo}</time>
        </div>
      </div>
      {isAccepted ? (
        <span className="bid-card__accepted-label">Kabul edildi</span>
      ) : isNotSelected ? (
        <span className="bid-card__not-selected-label">Seçilmedi</span>
      ) : isHighest ? (
        <span className="bid-card__highest-label">En yüksek</span>
      ) : null}
    </header>

    <strong className="bid-card__price">
      {bid.amount.toLocaleString('tr-TR')} <span>₺</span>
    </strong>
    {bid.message && <p className="bid-card__message">{bid.message}</p>}
    {canAccept && (
      <div className="bid-card__actions">
        {confirming ? (
          <div className="bid-card__confirm">
            <span>Bu teklifi kabul edip ilanı kapat?</span>
            <button
              className="bid-card__accept-button"
              type="button"
              disabled={accepting}
              onClick={() => onAccept?.(bid)}
            >
              {accepting ? 'İşleniyor...' : 'Evet, kabul et'}
            </button>
            <button
              className="bid-card__cancel-button"
              type="button"
              disabled={accepting}
              onClick={() => setConfirming(false)}
            >
              Vazgeç
            </button>
          </div>
        ) : (
          <button
            className="bid-card__accept-button"
            type="button"
            onClick={() => setConfirming(true)}
          >
            Teklifi kabul et
          </button>
        )}
      </div>
    )}
  </article>
  );
};
