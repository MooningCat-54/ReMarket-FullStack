import React, { useState } from "react";
import { Link } from "react-router-dom";
import type { Product } from "../../services/api";
import { ProfileLink } from "../Profile/ProfileLink";
import { usePublicProfile } from "../Profile/usePublicProfile";
import { getCategoryLabel } from "../../data/categories";
import { parseListingContent } from "../../data/listingContent";
import "./DashCard.css";

interface DashCardProps {
    product: Product;
    isOwner?: boolean;
    actionPending?: boolean;
    actionsDisabled?: boolean;
    onToggleActive?: (product: Product) => void;
    onDelete?: (product: Product) => void;
}

export const DashCard: React.FC<DashCardProps> = ({
    product,
    isOwner = false,
    actionPending = false,
    actionsDisabled = false,
    onToggleActive,
    onDelete,
}) => {
    const [confirmDelete, setConfirmDelete] = useState(false);
    const listingContent = parseListingContent(product.content);
    const { profile } = usePublicProfile(isOwner ? null : product.user_id);
    const sellerName = profile?.full_name?.trim() || profile?.username?.trim();

    return (
        <article className="dash-card">
            <div className="dash-card__header">
                <div className="dash-card__user-info">
                  <div className="dash-card__mini-avatar">
                    {sellerName?.slice(0, 1).toLocaleUpperCase('tr-TR') || '…'}
                  </div>
                  <span>
                    {isOwner ? 'İlanın' : (
                      <ProfileLink className="dash-card__seller-link" userId={product.user_id} />
                    )}{' '}
                    <span className="text-muted">{isOwner ? 'yayında' : 'ilan açtı'}</span>
                  </span>
                </div>
                <span className={`dash-card__status${product.is_active ? '' : ' dash-card__status--paused'}`}>
                    {product.is_active ? 'Yayında' : 'Duraklatıldı'}
                </span>
            </div>
            
            <h3 className="dash-card__title">{product.title}</h3>
            
            <div className="dash-card__tags">
                <span className="tag">{getCategoryLabel(product.category)}</span>
                <span className="tag">Güvenli Ticaret</span>
            </div>

            <p className="dash-card__desc">{listingContent.description}</p>
            
            <div className="dash-card__footer">
                <div className="dash-card__budget">
                    Fiyat: <span>{product.start_price?.toLocaleString('tr-TR')} ₺</span>
                    <small>{product.stock_count} adet</small>
                </div>
                <div className="dash-card__actions">
                    <Link className="dash-card__detail-link" to={`/product/${product.id}`}>
                        İlanı incele <span>→</span>
                    </Link>
                    {isOwner && (
                        <>
                            <Link className="dash-card__detail-link" to={`/create?edit=${product.id}`}>
                                Düzenle
                            </Link>
                            {!product.seller_is_corporate && (
                                <Link className="dash-card__detail-link" to={`/auction/${product.id}`}>
                                    Teklifleri gör
                                </Link>
                            )}
                        </>
                    )}
                </div>
            </div>
            {isOwner && (
                <div className="dash-card__management">
                    {confirmDelete ? (
                        <div className="dash-card__delete-confirm" role="group" aria-label="İlanı silme onayı">
                            <span>Bu ilanı silmek istediğine emin misin?</span>
                            <button
                                className="dash-card__manage-button dash-card__manage-button--danger"
                                type="button"
                                disabled={actionsDisabled}
                                onClick={() => onDelete?.(product)}
                            >
                                {actionPending ? 'Siliniyor...' : 'Evet, sil'}
                            </button>
                            <button
                                className="dash-card__manage-button"
                                type="button"
                                disabled={actionsDisabled}
                                onClick={() => setConfirmDelete(false)}
                            >
                                Vazgeç
                            </button>
                        </div>
                    ) : (
                        <>
                            <button
                                className="dash-card__manage-button"
                                type="button"
                                disabled={actionsDisabled}
                                onClick={() => onToggleActive?.(product)}
                            >
                                {actionPending ? 'Güncelleniyor...' : product.is_active ? 'Yayından kaldır' : 'Yeniden yayınla'}
                            </button>
                            <button
                                className="dash-card__manage-button dash-card__manage-button--danger"
                                type="button"
                                disabled={actionsDisabled}
                                onClick={() => setConfirmDelete(true)}
                            >
                                İlanı sil
                            </button>
                        </>
                    )}
                </div>
            )}
        </article>
    );
};