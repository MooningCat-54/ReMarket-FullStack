import React, { useState } from 'react';
import { getCategoryLabel } from '../../data/categories';
import { parseListingContent } from '../../data/listingContent';
import type { Product } from '../../services/api';
import { Badge } from '../ui/Badge';
import { ProfileLink } from '../Profile/ProfileLink';

interface Props {
  product: Product;
  isOpen: boolean;
}

export const AuctionShowcase: React.FC<Props> = ({ product, isOpen }) => {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const listingContent = parseListingContent(product.content);
  const hasImage = Boolean(product.photo_url && failedImageUrl !== product.photo_url);
  const formattedDate = new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  }).format(new Date(product.start_date));

  return (
    <section className="auction-showcase" aria-labelledby="auction-title">
      <div className={`auction-showcase__image${hasImage ? '' : ' auction-showcase__image--placeholder'}`}>
        {hasImage && <img className="auction-showcase__photo" src={product.photo_url ?? undefined} alt={product.title} onError={() => setFailedImageUrl(product.photo_url ?? null)} />}
        <div className="auction-showcase__status">
          <Badge variant={isOpen ? 'success' : 'neutral'} dot>{isOpen ? 'Teklife açık' : 'İlan kapalı'}</Badge>
        </div>
        {!hasImage && <div className="auction-showcase__image-fallback" aria-hidden="true"><span>RM</span><small>Görsel eklenmemiş</small></div>}
      </div>
      <section className="auction-showcase__info">
        <div className="auction-showcase__meta"><span className="auction-showcase__category">{getCategoryLabel(product.category)}</span><span>İlan #{product.id}</span></div>
        <h1 className="auction-showcase__title" id="auction-title">{product.title}</h1>
        <p className="auction-showcase__description">{listingContent.description || 'Bu ilan için açıklama eklenmemiş.'}</p>
        {listingContent.details.length > 0 && (
          <ul className="auction-showcase__details" aria-label="Ürün özellikleri">
            {listingContent.details.map((detail, index) => <li key={`${detail}-${index}`}>{detail}</li>)}
          </ul>
        )}
        <div className="auction-showcase__facts">
          <div className="auction-showcase__fact"><span>Başlangıç fiyatı</span><strong>{product.start_price.toLocaleString('tr-TR')} ₺</strong></div>
          <div className="auction-showcase__fact"><span>İlan tarihi</span><strong>{formattedDate}</strong></div>
          <div className="auction-showcase__fact"><span>Satıcı</span><ProfileLink userId={product.user_id} /></div>
        </div>
      </section>
    </section>
  );
};
