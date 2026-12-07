import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import {
  addFavoriteProducts,
  getProductPriceHistory,
  getProduct,
  removeFavoriteProduct,
  type PriceHistoryResponse,
  type Product,
} from '../../services/api';
import { PriceHistoryChart } from '../../components/Product/PriceHistoryChart';
import { ProfileLink } from '../../components/Profile/ProfileLink';
import { getCategoryLabel } from '../../data/categories';
import {
  CONDITION_UNSPECIFIED_LABEL,
  getProductCondition,
  getProductConditionLabel,
} from '../../data/listingCondition';
import { parseListingContent } from '../../data/listingContent';
import {
  getGuestFavoriteProductIds,
  getUserFavoriteProductIds,
  setGuestProductFavorite,
} from '../../utils/favorites';
import './ProductDetail.css';

export const ProductDetail: React.FC = () => {
  const { productId } = useParams<{ productId: string }>();
  const { user, status: authStatus } = useAuth();
  const currentUserId = user?.id ?? 0;
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [favorite, setFavorite] = useState(false);
  const [favoriteLoading, setFavoriteLoading] = useState(true);
  const [favoritePending, setFavoritePending] = useState(false);
  const [favoriteError, setFavoriteError] = useState<string | null>(null);
  const [priceHistory, setPriceHistory] = useState<PriceHistoryResponse | null>(null);
  const [priceHistoryLoading, setPriceHistoryLoading] = useState(true);
  const [priceHistoryError, setPriceHistoryError] = useState<string | null>(null);

  useEffect(() => {
    const loadProduct = async () => {
      const numericProductId = Number(productId);

      if (!numericProductId) {
        setError('Geçersiz ürün bağlantısı.');
        setLoading(false);
        return;
      }

      try {
        const foundProduct = await getProduct(numericProductId).catch((productError: unknown) => {
          if (productError instanceof Error && /bulunamad/i.test(productError.message)) return null;
          throw productError;
        });

        if (!foundProduct) {
          setError('Bu ilan bulunamadı veya artık aktif değil.');
        } else {
          setProduct(foundProduct);
          try {
            setPriceHistory(await getProductPriceHistory(foundProduct.id));
          } catch (historyError) {
            setPriceHistoryError(historyError instanceof Error ? historyError.message : 'Fiyat geçmişi yüklenemedi.');
          } finally {
            setPriceHistoryLoading(false);
          }
        }
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Ürün bilgileri yüklenemedi.');
      } finally {
        setLoading(false);
      }
    };

    if (authStatus === 'loading') return;
    void loadProduct();
  }, [productId, authStatus, currentUserId]);

  useEffect(() => {
    let cancelled = false;
    const loadFavoriteState = async () => {
      if (authStatus === 'loading') return;
      setFavoriteLoading(true);
      try {
        const favoriteIds = Number.isInteger(currentUserId) && currentUserId > 0
          ? await getUserFavoriteProductIds(currentUserId)
          : getGuestFavoriteProductIds();
        if (!cancelled) setFavorite(favoriteIds.includes(Number(productId)));
      } catch (loadError) {
        if (!cancelled) {
          setFavoriteError(loadError instanceof Error ? loadError.message : 'Favori durumu yüklenemedi.');
        }
      } finally {
        if (!cancelled) setFavoriteLoading(false);
      }
    };

    void loadFavoriteState();
    return () => { cancelled = true; };
  }, [productId, authStatus, currentUserId]);

  const toggleFavorite = async () => {
    if (!product) return;

    setFavoriteError(null);
    setFavoritePending(true);
    try {
      if (Number.isInteger(currentUserId) && currentUserId > 0) {
        if (favorite) {
          await removeFavoriteProduct(currentUserId, product.id);
        } else {
          const result = await addFavoriteProducts(currentUserId, [product.id]);
          if (!result.product_ids.includes(product.id)) {
            throw new Error('Bu ilan favorilere eklenemedi.');
          }
        }
      } else {
        setGuestProductFavorite(product.id, !favorite);
      }
      setFavorite((current) => !current);
    } catch (actionError) {
      setFavoriteError(actionError instanceof Error ? actionError.message : 'Favori durumu güncellenemedi.');
    } finally {
      setFavoritePending(false);
    }
  };

  const listingContent = product ? parseListingContent(product.content) : null;
  const productCondition = product ? getProductCondition(product) : null;

  if (loading) return <main className="product-detail__status">Ürün yükleniyor...</main>;
  if (error || !product) return <main className="product-detail__status product-detail__status--error">{error || 'Ürün bulunamadı.'}</main>;

  return (
    <main className="product-detail">
      <nav className="product-detail__breadcrumb" aria-label="Sayfa yolu">
        <Link to="/marketplace">Piyasa</Link>
        <span>/</span>
        <span>{getCategoryLabel(product.category)}</span>
      </nav>

      <div className="product-detail__layout">
        <section className="product-detail__gallery" aria-label="Ürün görselleri">
          <div className="product-detail__image-frame">
            {product.photo_url ? (
              <img className="product-detail__image" src={product.photo_url} alt={product.title} />
            ) : (
              <div className="product-detail__image-fallback" aria-label="Ürün görseli eklenmemiş">
                <span>RM</span>
                <small>Görsel eklenmemiş</small>
              </div>
            )}
            <div className="product-detail__badges">
              <Badge variant="info">{getCategoryLabel(product.category)}</Badge>
              <Badge variant={productCondition === 'new' ? 'success' : 'warning'}>
                {productCondition ? getProductConditionLabel(productCondition) : CONDITION_UNSPECIFIED_LABEL}
              </Badge>
              <Badge variant={product.is_active ? 'success' : 'warning'} dot>
                {product.is_active ? 'Aktif İlan' : 'Duraklatılmış İlan'}
              </Badge>
            </div>
          </div>
        </section>

        <aside className="product-detail__purchase">
          <div className="product-detail__seller">
            <span className="product-detail__seller-label">Satıcı</span>
            <ProfileLink className="product-detail__seller-name" userId={product.user_id} />
            <Badge variant="success" dot>Onaylı satıcı</Badge>
          </div>

          <h1 className="product-detail__title">{product.title}</h1>

          <div className="product-detail__price-block">
            <span className="product-detail__price-label">
              {product.stock_count > 1 ? 'Adet fiyatı' : 'İlan fiyatı'}
            </span>
            <strong className="product-detail__price">
              {product.start_price.toLocaleString('tr-TR')} ₺
            </strong>
          </div>

          <div className="product-detail__stock">
            <span>Stok</span>
            <strong>{product.stock_count} adet</strong>
          </div>

          <div className="product-detail__actions">
            {product.seller_is_corporate ? (
              <Link
                className="product-detail__message-link btn-outline"
                to={`/messages?recipient=${product.user_id}&product=${product.id}`}
              >
                Satın almak için mesaj gönder
              </Link>
            ) : (
              <Link className="product-detail__bid-link" to={`/auction/${product.id}`}>
                <Button variant="primary" className="w-full">Teklif Ver / Mezata Git</Button>
              </Link>
            )}
            {currentUserId !== product.user_id && (
              <Link
                className="product-detail__message-link btn-outline"
                to={`/messages?recipient=${product.user_id}&product=${product.id}`}
              >
                Satıcıya Mesaj Gönder
              </Link>
            )}
            <Button
              variant="ghost"
              className="w-full"
              aria-pressed={favorite}
              disabled={favoriteLoading || favoritePending}
              onClick={toggleFavorite}
            >
              {favoriteLoading ? 'Favori durumu yükleniyor...' : favoritePending
                ? 'Kaydediliyor...'
                : favorite ? 'Favorilerden Çıkar' : 'Favorilere Ekle'}
            </Button>
            {favoriteError && <p className="product-detail__status product-detail__status--error" role="alert">{favoriteError}</p>}
          </div>

          <div className="product-detail__protection">
            <strong>Güvenli ticaret</strong>
            <span>Satıcı ve ilan bilgilerini kontrol edin.</span>
          </div>
        </aside>
      </div>

      <section className="product-detail__description">
        <h2>Ürün Açıklaması</h2>
        <p>{listingContent?.description || 'Satıcı henüz açıklama eklememiş.'}</p>
        {listingContent && listingContent.details.length > 0 && (
          <div className="product-detail__specifications">
            <h3>Ürün özellikleri</h3>
            <dl>
              {listingContent.details.map((detail) => {
                const [label, ...valueParts] = detail.split(':');
                return (
                  <div className="product-detail__specification" key={detail}>
                    <dt>{label}</dt>
                    <dd>{valueParts.join(':').trim()}</dd>
                  </div>
                );
              })}
            </dl>
          </div>
        )}
      </section>
      <PriceHistoryChart
        history={priceHistory}
        loading={priceHistoryLoading}
        error={priceHistoryError}
      />
    </main>
  );
};
