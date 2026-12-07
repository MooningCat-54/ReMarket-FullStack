import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { GlassInput } from '../../components/ui/GlassInput';
import { Textarea } from '../../components/ui/TextArea';
import { useAuth } from '../../auth/useAuth';
import { createBid } from '../../services/api';
import './AuctionForm.css';

interface AuctionFormProps {
  productId: number;
  currentPrice: number;
  minimumOffer: number;
  isOpen: boolean;
  isSignedIn: boolean;
  isOwner: boolean;
  onBidCreated: () => void;
}

export const AuctionForm: React.FC<AuctionFormProps> = ({
  productId,
  currentPrice,
  minimumOffer,
  isOpen,
  isSignedIn,
  isOwner,
  onBidCreated,
}) => {
  const { user } = useAuth();
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const parsedAmount = Number(amount);

    if (!user) {
      setError('Teklif vermek için giriş yapmalısın.');
      return;
    }

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount < minimumOffer) {
      setError(`Teklifin en az ${minimumOffer.toLocaleString('tr-TR')} ₺ olmalı.`);
      return;
    }

    try {
      setLoading(true);
      await createBid({
        product_id: productId,
        amount: parsedAmount,
        message: message.trim() || undefined,
      });

      setAmount('');
      setMessage('');
      onBidCreated();
    } catch (bidError) {
      setError(bidError instanceof Error ? bidError.message : 'Teklif verilemedi. Lütfen tekrar dene.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) {
    return (
      <div className="auction-stream__notice">
        <strong>Bu ilan teklife kapalı</strong>
        <p>Şu an bu ilana yeni teklif gönderilemiyor.</p>
      </div>
    );
  }

  if (isOwner) {
    return (
      <div className="auction-stream__notice">
        <strong>Bu senin ilanının</strong>
        <p>Kendi ilanına teklif veremezsin.</p>
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="auction-stream__notice">
        <strong>Teklif vermek için giriş yap</strong>
        <p>Giriş yaptıktan sonra bu ilan için teklifini iletebilirsin.</p>
        <Link className="auction-stream__login" to="/auth">Giriş yap <span aria-hidden="true">→</span></Link>
      </div>
    );
  }

  return (
    <form className="auction-stream__form" onSubmit={handleSubmit}>
      <div className="auction-stream__form-heading">
        <div>
          <span className="auction-stream__eyebrow">Teklifini ilet</span>
          <h3>Bir sonraki adım sende</h3>
        </div>
      </div>

      {error && <p className="auction-stream__form-error" role="alert">{error}</p>}

      <div className="auction-stream__form-price">
        <label className="auction-stream__form-label" htmlFor="auction-offer">Teklif tutarı</label>
        <div className="auction-stream__form-input">
          <GlassInput
            id="auction-offer"
            type="number"
            min={minimumOffer}
            step="1"
            inputMode="decimal"
            placeholder={currentPrice.toLocaleString('tr-TR')}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            required
          />
          <span aria-hidden="true">₺</span>
        </div>
        <p className="auction-stream__form-hint">
          {minimumOffer > currentPrice
            ? `Mevcut en yüksek teklifin üzerine çık: en az ${minimumOffer.toLocaleString('tr-TR')} ₺`
            : `Başlangıç fiyatı: ${minimumOffer.toLocaleString('tr-TR')} ₺`}
        </p>
      </div>

      <div className="auction-stream__form-message">
        <label className="auction-stream__form-label" htmlFor="auction-message">Satıcıya not <span>(isteğe bağlı)</span></label>
        <Textarea
          id="auction-message"
          className="auction-stream__form-textarea"
          placeholder="Teslimat veya ürünle ilgili kısa bir not ekle"
          rows={3}
          maxLength={300}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        <span className="auction-stream__form-counter">{message.length}/300</span>
      </div>

      <Button className="auction-stream__submit" type="submit" disabled={loading}>
        {loading ? 'Gönderiliyor...' : 'Teklif gönder'}
        {!loading && <span aria-hidden="true">→</span>}
      </Button>
    </form>
  );
};
