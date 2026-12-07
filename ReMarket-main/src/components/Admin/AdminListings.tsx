import React from 'react';
import { Link } from 'react-router-dom';
import { getCategoryLabel } from '../../data/categories';
import {
  CONDITION_UNSPECIFIED_LABEL,
  getProductCondition,
  getProductConditionLabel,
} from '../../data/listingCondition';
import type { AdminUser, Product } from '../../services/api';
import { formatDate } from '../../utils/formatDate';

interface Props {
  products: Product[];
  users: AdminUser[];
  search: string;
  error: string | null;
  actionError: string | null;
  pendingAction: string | null;
  onSearchChange: (value: string) => void;
  onToggle: (product: Product) => void;
}

const getUserName = (users: AdminUser[], userId: number) => {
  const user = users.find((item) => item.id === userId);
  return user?.full_name || user?.username || 'Kullanıcı';
};

const getConditionLabel = (product: Product) => {
  const condition = getProductCondition(product);
  return condition ? getProductConditionLabel(condition) : CONDITION_UNSPECIFIED_LABEL;
};

export const AdminListings: React.FC<Props> = ({
  products, users, search, error, actionError, pendingAction, onSearchChange, onToggle,
}) => (
  <>
    <div className="admin-section-heading">
      <div><span className="admin-page__eyebrow">İçerik denetimi</span><h2>İlanlar <span>{products.length}</span></h2></div>
      <label className="admin-search"><span className="sr-only">İlan ara</span><input value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Başlık, kategori veya ID ara" /></label>
    </div>
    {actionError && <p className="admin-feedback admin-feedback--error" role="alert">{actionError}</p>}
    {error ? <p className="admin-empty admin-empty--error" role="alert">{error}</p> : (
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>İlan</th>
              <th>Satıcı</th>
              <th>Ürün durumu</th>
              <th>Fiyat</th>
              <th>Stok</th>
              <th>Durum</th>
              <th>İşlem</th>
            </tr>
          </thead>
          <tbody>{products.map((product) => (
            <tr key={product.id}>
              <td><Link to={`/product/${product.id}`}>{product.title}</Link><small>#{product.id} · {getCategoryLabel(product.category)} · {formatDate(product.start_date)}</small></td>
              <td><Link to={`/profile/${product.user_id}`}>{getUserName(users, product.user_id)}</Link></td>
              <td>{getConditionLabel(product)}</td>
              <td>{product.start_price.toLocaleString('tr-TR')} ₺</td><td>{product.stock_count}</td>
              <td><span className={`admin-status${product.is_active ? ' admin-status--active' : ' admin-status--paused'}`}>{product.is_active ? 'Yayında' : 'Duraklatıldı'}</span></td>
              <td><button className="admin-row-action" type="button" disabled={pendingAction !== null} onClick={() => onToggle(product)}>
                {pendingAction === `product-${product.id}` ? 'Kaydediliyor...' : product.is_active ? 'Yayından kaldır' : 'Yeniden aç'}
              </button></td>
            </tr>
          ))}</tbody>
        </table>
        {products.length === 0 && <p className="admin-empty">Aramanla eşleşen ilan bulunamadı.</p>}
      </div>
    )}
  </>
);
