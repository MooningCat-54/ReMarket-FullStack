import React from 'react';
import { Link } from 'react-router-dom';
import { DashCard } from '../Dashboard/DashCard';
import type { Product } from '../../services/api';

interface Props {
  products: Product[];
  productsError: string | null;
  managementError: string | null;
  pendingProductId: number | null;
  onToggleActive: (product: Product) => void;
  onDelete: (product: Product) => void;
}

export const StoreInventory: React.FC<Props> = ({
  products, productsError, managementError, pendingProductId, onToggleActive, onDelete,
}) => (
  <section className="store-management__inventory">
    <div className="store-management__section-heading">
      <div><span className="store-management__section-eyebrow">Ürün operasyonları</span><h2>Mağaza ilanları <span>{products.length}</span></h2></div>
      <Link to="/create">İlan oluştur <span aria-hidden="true">+</span></Link>
    </div>
    {productsError && <p className="store-management__message store-management__message--error" role="alert">{productsError}</p>}
    {managementError && <p className="store-management__message store-management__message--error" role="alert">{managementError}</p>}
    {products.length > 0 ? (
      <div className="store-management__listing-list">
        {products.map((product) => (
          <DashCard
            key={product.id}
            product={product}
            isOwner
            actionPending={pendingProductId === product.id}
            actionsDisabled={pendingProductId !== null}
            onToggleActive={onToggleActive}
            onDelete={onDelete}
          />
        ))}
      </div>
    ) : productsError ? null : (
      <div className="store-management__empty"><strong>Mağazada henüz ilan yok</strong><p>İlk ürününü ekleyerek mağaza vitrininı oluşturmaya başlayabilirsin.</p><Link to="/create">İlk ilanı oluştur <span aria-hidden="true">→</span></Link></div>
    )}
  </section>
);
