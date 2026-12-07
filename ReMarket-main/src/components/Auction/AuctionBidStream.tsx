import React from 'react';
import { Link } from 'react-router-dom';
import { AuctionForm } from './AuctionForm';
import { BidCard } from './BidCard';
import type { Bid, Product } from '../../services/api';

interface Props {
  product: Product;
  bids: Bid[];
  refreshing: boolean;
  acceptError: string | null;
  acceptingBidId: number | null;
  isSignedIn: boolean;
  isOwner: boolean;
  isOpen: boolean;
  currentPrice: number;
  minimumOffer: number;
  onRefresh: () => void;
  onAcceptBid: (bid: Bid) => void;
  onBidCreated: () => void;
}

export const AuctionBidStream: React.FC<Props> = ({
  product, bids, refreshing, acceptError, acceptingBidId, isSignedIn, isOwner, isOpen,
  currentPrice, minimumOffer, onRefresh, onAcceptBid, onBidCreated,
}) => {
  const orderedBids = [...bids].sort((a, b) =>
    b.amount - a.amount || Date.parse(b.created_at) - Date.parse(a.created_at),
  );
  const acceptedBid = orderedBids.find((bid) => bid.status === 'accepted');
  const formattedDate = (date: string) => new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  }).format(new Date(date));

  return (
    <aside className="auction-stream" aria-label="Teklifler">
      <header className="auction-stream__header">
        <div><span className="auction-stream__eyebrow">İlan hareketliliği</span><h2 className="auction-stream__title">Teklif akışı</h2></div>
        <button className="auction-stream__refresh" type="button" onClick={onRefresh} disabled={refreshing}>
          <span aria-hidden="true">{refreshing ? '…' : '↻'}</span>{refreshing ? 'Yenileniyor' : 'Yenile'}
        </button>
      </header>
      <div className="auction-stream__summary">
        <div className="auction-stream__current"><span>{orderedBids[0] ? 'En yüksek teklif' : 'Başlangıç fiyatı'}</span><strong>{currentPrice.toLocaleString('tr-TR')} <small>₺</small></strong></div>
        <div className="auction-stream__count"><strong>{bids.length}</strong><span>toplam teklif</span></div>
      </div>
      {acceptedBid && (
        <section className="auction-stream__accepted" aria-live="polite">
          <span className="auction-stream__accepted-icon" aria-hidden="true">✓</span>
          <div><strong>Teklif kabul edildi</strong><p>{acceptedBid.amount.toLocaleString('tr-TR')} ₺ tutarındaki teklif sonuçlandı.</p></div>
          <Link to={`/messages?recipient=${acceptedBid.user_id}&product=${product.id}`}>Alıcıyla mesajlaş <span aria-hidden="true">→</span></Link>
        </section>
      )}
      {acceptError && <p className="auction-stream__accept-error" role="alert">{acceptError}</p>}
      <div className="auction-stream__list" aria-live="polite">
        {orderedBids.length === 0 ? (
          <div className="auction-stream__empty"><span className="auction-stream__empty-icon" aria-hidden="true">↗</span><strong>İlk teklifi sen ver</strong><p>Bu ilana henüz teklif gelmedi. Teklifini aşağıdan iletebilirsin.</p></div>
        ) : orderedBids.map((bid, index) => (
          <BidCard
            key={bid.id}
            bid={bid}
            timeAgo={formattedDate(bid.created_at)}
            isHighest={index === 0}
            isOwner={isOwner}
            auctionOpen={isOpen}
            accepting={acceptingBidId === bid.id}
            onAccept={onAcceptBid}
          />
        ))}
      </div>
      <AuctionForm productId={product.id} currentPrice={currentPrice} minimumOffer={minimumOffer} isOpen={isOpen} isSignedIn={isSignedIn} isOwner={isOwner} onBidCreated={onBidCreated} />
      <p className="auction-stream__note">Teklifler anlık güncellenmeyebilir. Son durumu görmek için yenile düğmesini kullan.</p>
    </aside>
  );
};
