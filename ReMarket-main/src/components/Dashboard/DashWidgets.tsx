// DashWidgets.tsx
import React from "react";
import { Link } from "react-router-dom";
import type { Product } from "../../services/api";
import { getCategoryLabel } from "../../data/categories";
import "./DashWidgets.css";

interface DashWidgetsProps {
  products?: Product[];
  loading: boolean;
  error: string | null;
}

export const DashWidgets: React.FC<DashWidgetsProps> = ({ products = [], loading, error }) => {
    return (
        <aside className="dash-widgets">
            <section className="box-surface dash-widgets__box--highlight">
                <span className="dash-widgets__eyebrow">Satışa hazır mısın?</span>
                <h2 className="dash-widgets__title">Donanımına yeni bir sahip bul.</h2>
                <p className="dash-widgets__desc">İlanını oluştur, alıcılarla ve mezatlarla buluş.</p>
                <Link className="dash-widgets__primary-link" to="/create">İlan oluştur <span>→</span></Link>
            </section>

            <section className="box-surface dash-widgets__market">
                <div className="dash-widgets__header">
                    <div>
                        <span className="dash-widgets__eyebrow">Keşfet</span>
                        <h2 className="dash-widgets__title">Yeni ilanlar</h2>
                    </div>
                    <Link className="dash-widgets__view-all" to="/marketplace">Tümü</Link>
                </div>
                {loading ? (
                    <p className="dash-widgets__empty">İlanlar yükleniyor...</p>
                ) : error ? (
                    <p className="dash-widgets__empty">İlanlar şu anda yüklenemedi.</p>
                ) : products.length > 0 ? (
                    <ul className="dash-widgets__product-list">
                        {products.slice(0, 4).map((product) => (
                            <li className="dash-widgets__product" key={product.id}>
                                <Link to={`/product/${product.id}`}>
                                    <span className="dash-widgets__product-category">{getCategoryLabel(product.category)}</span>
                                    <strong>{product.title}</strong>
                                    <span className="dash-widgets__product-price">{product.start_price.toLocaleString('tr-TR')} ₺</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="dash-widgets__empty">Şu an listelenecek yeni ilan yok.</p>
                )}
            </section>

            <section className="dash-widgets__note">
                <span className="dash-widgets__note-icon" aria-hidden="true">i</span>
                <p>Mezatlara katılmak için ürün detayını açıp teklif akışını takip edebilirsin.</p>
            </section>
        </aside>
    );
};