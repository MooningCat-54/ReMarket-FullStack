import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { AuctionBidStream } from '../../components/Auction/AuctionBidStream';
import { AuctionShowcase } from '../../components/Auction/AuctionShowcase';
import { acceptBid, getBids, getProduct, type Bid, type Product } from '../../services/api';
import './LiveAuction.css';

export const LiveAuction: React.FC = () => {
  const { productId } = useParams<{ productId: string }>();
  const numericProductId = Number(productId);
  const { user } = useAuth();
  const currentUserId = user?.id ?? 0;
  const isSignedIn = user !== null;
  const [product, setProduct] = useState<Product | null>(null);
  const [bids, setBids] = useState<Bid[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [acceptingBidId, setAcceptingBidId] = useState<number | null>(null);

  const fetchAuctionData = useCallback(async () => {
    if (!Number.isInteger(numericProductId) || numericProductId <= 0) {
      setError('Geçerli bir ilan numarası bulunamadı.');
      setLoading(false);
      return;
    }
    setError(null);
    try {
      // Satılmış/pasif ilanı da sahibi ve teklif verenler görebilir; yetkiyi sunucu belirler (yoksa 404).
      const productData = await getProduct(numericProductId).catch((productError: unknown) => {
        if (productError instanceof Error && /bulunamad/i.test(productError.message)) return null;
        throw productError;
      });
      setProduct(productData);
      setBids(productData ? await getBids(numericProductId) : []);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Mezat bilgileri yüklenemedi.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [numericProductId]);

  useEffect(() => {
    const loadAuctionData = async () => {
      await fetchAuctionData();
    };
    void loadAuctionData();
  }, [fetchAuctionData]);

  const orderedBids = useMemo(
    () => [...bids].sort((a, b) => b.amount - a.amount || Date.parse(b.created_at) - Date.parse(a.created_at)),
    [bids],
  );
  const highestBid = orderedBids[0];
  const currentPrice = Math.max(highestBid?.amount ?? 0, product?.start_price ?? 0);
  const minimumOffer = highestBid
    ? Math.max(product?.start_price ?? 0, highestBid.amount + 1)
    : currentPrice;
  const isOwner = Boolean(product && isSignedIn && product.user_id === currentUserId);
  const isOpen = Boolean(product?.is_active);

  const handleRefresh = () => {
    setRefreshing(true);
    void fetchAuctionData();
  };

  const handleAcceptBid = async (bid: Bid) => {
    setAcceptError(null);
    setAcceptingBidId(bid.id);
    try {
      const result = await acceptBid(bid.id);
      setProduct(result.product);
      setBids((current) => current.map((currentBid) => ({
        ...currentBid,
        status: currentBid.id === result.accepted_bid.id ? 'accepted' : 'not_selected',
      })));
    } catch (actionError) {
      setAcceptError(actionError instanceof Error ? actionError.message : 'Teklif kabul edilemedi.');
    } finally {
      setAcceptingBidId(null);
    }
  };

  if (loading) {
    return <main className="auction-page"><div className="auction-state" role="status">İlan ve teklifler yükleniyor...</div></main>;
  }

  if (error) {
    return (
      <main className="auction-page">
        <section className="auction-state auction-state--error" role="alert">
          <span className="auction-state__eyebrow">Bir sorun oluştu</span><h1>Teklif bilgileri yüklenemedi</h1><p>{error}</p>
          <button className="auction-state__retry" type="button" onClick={handleRefresh}>Tekrar dene</button>
        </section>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="auction-page">
        <section className="auction-state">
          <span className="auction-state__eyebrow">İlan bulunamadı</span><h1>Bu ilan artık mevcut değil</h1><p>İlan kaldırılmış veya bağlantı hatalı olabilir.</p>
          <Link className="auction-state__retry" to="/marketplace">Piyasaya dön</Link>
        </section>
      </main>
    );
  }

  if (product.seller_is_corporate) {
    return (
      <main className="auction-page">
        <section className="auction-state">
          <span className="auction-state__eyebrow">Kurumsal ilan</span>
          <h1>Bu üründe mezat bulunmuyor</h1>
          <p>Kurumsal satıcılar sabit satış fiyatı üzerinden işlem yapar. Satın almak için satıcıyla mesajlaşabilirsin.</p>
          <Link className="auction-state__retry" to={`/messages?recipient=${product.user_id}&product=${product.id}`}>Satıcıya mesaj gönder</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="auction-page">
      <nav className="auction-breadcrumb" aria-label="Sayfa konumu">
        <Link to="/marketplace">Piyasa</Link><span aria-hidden="true">/</span><span>Teklifler</span>
      </nav>
      <div className="auction-layout">
        <AuctionShowcase product={product} isOpen={isOpen} />
        <AuctionBidStream
          product={product}
          bids={bids}
          refreshing={refreshing}
          acceptError={acceptError}
          acceptingBidId={acceptingBidId}
          isSignedIn={isSignedIn}
          isOwner={isOwner}
          isOpen={isOpen}
          currentPrice={currentPrice}
          minimumOffer={minimumOffer}
          onRefresh={handleRefresh}
          onAcceptBid={handleAcceptBid}
          onBidCreated={fetchAuctionData}
        />
      </div>
    </main>
  );
};
