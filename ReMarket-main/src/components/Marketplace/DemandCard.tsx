import React from "react";
import { Link } from "react-router-dom";
import "./DemandCard.css";

import { getCategoryLabel } from "../../data/categories";
import {
    CONDITION_UNSPECIFIED_LABEL,
    getProductCondition,
    getProductConditionLabel,
} from "../../data/listingCondition";
import { parseListingContent } from "../../data/listingContent";
import type { Product } from "../../services/api";

interface DemandCardProps {
    product: Product;
}

export const DemandCard: React.FC<DemandCardProps> = ({ product }) => {
    const listingContent = parseListingContent(product.content);
    const specificationHighlights = listingContent.details
        .filter((detail) => !detail.startsWith('Ürün durumu:'))
        .slice(0, 3);
    const condition = getProductCondition(product);

    return(
        <article className="glass-demand-card">
            <div className="glass-demand-card__top-accent" aria-hidden="true"></div>
            
            <div className="glass-demand-card__layout">
                <div className="glass-demand-card__image-area">
                    {product.photo_url ? (
                        <Link
                            to={`/product/${product.id}`}
                            className="glass-demand-card__image-link"
                            aria-label={`${product.title} ilanını görüntüle`}
                        >
                            <img src={product.photo_url} alt="" className="glass-demand-card__image" />
                        </Link>
                    ) : (
                        <Link
                            to={`/product/${product.id}`}
                            className="glass-demand-card__image-link"
                            aria-label={`${product.title} ilanını görüntüle. Ürün görseli eklenmemiş.`}
                        >
                            <span className="glass-demand-card__image-fallback">
                                <span>RM</span>
                                <small>Görsel eklenmemiş</small>
                            </span>
                        </Link>
                    )}
                    <span className={`glass-demand-card__condition${condition ? ` glass-demand-card__condition--${condition}` : ' glass-demand-card__condition--unknown'}`}>
                        {condition ? getProductConditionLabel(condition) : CONDITION_UNSPECIFIED_LABEL}
                    </span>
                </div>

                <div className="glass-demand-card__main">
                    <div className="glass-demand-card__tags">
                        <span className="tag tag--blue">{getCategoryLabel(product.category)}</span>
                        <span className="glass-demand-card__status"><span></span> Aktif ilan</span>
                    </div>
                    <Link
                        to={`/product/${product.id}`}
                        aria-label={`${product.title} ilanını görüntüle`}
                    >
                    <h3 className="glass-demand-card__title">{product.title}</h3>
                    </Link>
                    <p className="glass-demand-card__specs">
                        {listingContent.description || 'Satıcı henüz açıklama eklememiş.'}
                    </p>
                    {specificationHighlights.length > 0 && (
                        <ul className="glass-demand-card__highlights" aria-label="Ürün özellikleri">
                            {specificationHighlights.map((detail) => {
                                const [label, ...valueParts] = detail.split(':');
                                return (
                                    <li key={detail}>
                                        <span>{label}</span>
                                        <strong>{valueParts.join(':').trim()}</strong>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>

                <div className="glass-demand-card__action-area">
                    <div className="glass-demand-card__budget-info">
                        <span className="glass-demand-card__budget-label">İlan Fiyatı</span>
                        <span className="glass-demand-card__budget-amount">
                            {product.start_price?.toLocaleString('tr-TR')} <small>₺</small>
                        </span>
                        <span className="glass-demand-card__stock">{product.stock_count} adet mevcut</span>
                    </div>
                    <div className="glass-demand-card__actions">
                        <Link to={`/product/${product.id}`} className="glass-demand-card__detail-link">
                            İlanı İncele
                        </Link>
                        {!product.seller_is_corporate && (
                            <Link to={`/auction/${product.id}`} className="glass-demand-card__bid-link">
                                Teklif Ver
                            </Link>
                        )}
                    </div>
                </div>

            </div>
        </article>
    );
};