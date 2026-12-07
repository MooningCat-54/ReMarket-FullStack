import React from 'react';
import { Link } from 'react-router-dom';
import { getCategoryLabel } from '../../data/categories';
import type { AdminReport, AdminUser, Product } from '../../services/api';

export type AdminResources = 'products' | 'users' | 'reports';

interface AdminOverviewProps {
  products: Product[];
  users: AdminUser[];
  reports: AdminReport[];
  errors: Partial<Record<AdminResources, string>>;
  loading: boolean;
  actionError: string | null;
  onOpenListings: () => void;
}

export const AdminOverview: React.FC<AdminOverviewProps> = ({
  products,
  users,
  reports,
  errors,
  loading,
  actionError,
  onOpenListings,
}) => {
  const activeProducts = products.filter((product) => product.is_active).length;
  const activeUsers = users.filter((user) => user.is_active).length;
  const usersById = new Map(users.map((user) => [user.id, user]));
  const pendingReports = reports.filter((report) => report.status === 'pending').length;

  return (
    <>
      <div className="admin-section-heading">
        <div>
          <span className="admin-page__eyebrow">Bugünün görünümü</span>
          <h2>Genel bakış</h2>
        </div>
      </div>
      <div className="admin-metrics">
        <article className="admin-metric">
          <span>Toplam ilan</span>
          <strong>{errors.products || (loading && products.length === 0) ? '—' : products.length}</strong>
          <small>{errors.products ? 'İlan bilgisi alınamadı' : `${activeProducts} yayında`}</small>
        </article>
        <article className="admin-metric">
          <span>Kullanıcılar</span>
          <strong>{errors.users || (loading && users.length === 0) ? '—' : users.length}</strong>
          <small>{errors.users ? 'Kullanıcı bilgisi alınamadı' : `${activeUsers} aktif hesap`}</small>
        </article>
        <article className="admin-metric admin-metric--attention">
          <span>Bekleyen rapor</span>
          <strong>{errors.reports || (loading && reports.length === 0) ? '—' : pendingReports}</strong>
          <small>{errors.reports ? 'Rapor bilgisi alınamadı' : 'İnceleme bekliyor'}</small>
        </article>
      </div>

      {(errors.users || errors.reports) && (
        <div className="admin-feedback admin-feedback--error" role="alert">
          {errors.users && <p>Kullanıcılar: {errors.users}</p>}
          {errors.reports && <p>Raporlar: {errors.reports}</p>}
        </div>
      )}

      {actionError && <p className="admin-feedback admin-feedback--error" role="alert">{actionError}</p>}

      <section className="admin-recent">
        <div className="admin-section-heading">
          <div>
            <span className="admin-page__eyebrow">Son eklenenler</span>
            <h2>İlan inceleme</h2>
          </div>
          <button className="admin-text-button" type="button" onClick={onOpenListings}>Tüm ilanlar →</button>
        </div>
        {errors.products ? (
          <p className="admin-empty">{errors.products}</p>
        ) : products.length === 0 && loading ? (
          <p className="admin-empty">İlanlar yükleniyor...</p>
        ) : products.length === 0 ? (
          <p className="admin-empty">Gösterilecek ilan yok.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>İlan</th><th>Satıcı</th><th>Fiyat</th><th>Durum</th></tr></thead>
              <tbody>
                {[...products].sort((a, b) => Date.parse(b.start_date) - Date.parse(a.start_date)).slice(0, 5).map((product) => (
                  <tr key={product.id}>
                    <td><Link to={`/product/${product.id}`}>{product.title}</Link><small>#{product.id} · {getCategoryLabel(product.category)}</small></td>
                    <td><Link to={`/profile/${product.user_id}`}>{usersById.get(product.user_id)?.full_name || usersById.get(product.user_id)?.username || 'Kullanıcı'}</Link></td>
                    <td>{product.start_price.toLocaleString('tr-TR')} ₺</td>
                    <td><span className={`admin-status${product.is_active ? ' admin-status--active' : ' admin-status--paused'}`}>{product.is_active ? 'Yayında' : 'Duraklatıldı'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
};
