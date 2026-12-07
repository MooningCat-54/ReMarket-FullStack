import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminListings } from '../../components/Admin/AdminListings';
import { AdminOverview, type AdminResources } from '../../components/Admin/AdminOverview';
import { AdminReports } from '../../components/Admin/AdminReports';
import { AdminSidebar, type AdminSection } from '../../components/Admin/AdminSidebar';
import { AdminUsers } from '../../components/Admin/AdminUsers';
import {
  getAdminProducts,
  getAdminReports,
  getAdminUsers,
  updateAdminProduct,
  updateAdminReport,
  updateAdminUser,
  type AdminReport,
  type AdminUser,
  type Product,
} from '../../services/api';
import './Admin.css';

const includesQuery = (value: string, query: string) =>
  value.toLocaleLowerCase('tr-TR').includes(query);

export const Admin: React.FC = () => {
  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [products, setProducts] = useState<Product[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<AdminResources, string>>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const loadAdminData = useCallback(async () => {
    setErrors({});
    const [productResult, userResult, reportResult] = await Promise.allSettled([
      getAdminProducts(), getAdminUsers(), getAdminReports(),
    ]);
    const nextErrors: Partial<Record<AdminResources, string>> = {};

    if (productResult.status === 'fulfilled') setProducts(productResult.value);
    else nextErrors.products = productResult.reason instanceof Error ? productResult.reason.message : 'İlanlar yüklenemedi.';

    if (userResult.status === 'fulfilled') setUsers(userResult.value);
    else nextErrors.users = userResult.reason instanceof Error ? userResult.reason.message : 'Kullanıcılar yüklenemedi.';

    if (reportResult.status === 'fulfilled') setReports(reportResult.value);
    else nextErrors.reports = reportResult.reason instanceof Error ? reportResult.reason.message : 'Raporlar yüklenemedi.';

    setErrors(nextErrors);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    const loadData = async () => {
      await loadAdminData();
    };
    void loadData();
  }, [loadAdminData, refreshKey]);

  const query = search.trim().toLocaleLowerCase('tr-TR');
  const visibleProducts = useMemo(() => products.filter((product) =>
    !query || includesQuery(`${product.title} ${product.id} ${product.user_id} ${product.category}`, query),
  ), [products, query]);
  const visibleUsers = useMemo(() => users.filter((user) =>
    !query || includesQuery(`${user.full_name} ${user.username} ${user.email} ${user.id}`, query),
  ), [query, users]);
  const visibleReports = useMemo(() => reports.filter((report) =>
    !query || includesQuery(`${report.reason} ${report.target_type} ${report.target_id} ${report.reporter_id}`, query),
  ), [query, reports]);

  const handleSectionChange = (section: AdminSection) => {
    setActiveSection(section);
    setSearch('');
  };

  const handleProductToggle = async (product: Product) => {
    setActionError(null);
    setPendingAction(`product-${product.id}`);
    try {
      const updated = await updateAdminProduct(product.id, !product.is_active);
      setProducts((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'İlan güncellenemedi.');
    } finally {
      setPendingAction(null);
    }
  };

  const handleUserToggle = async (user: AdminUser) => {
    setActionError(null);
    setPendingAction(`user-${user.id}`);
    try {
      const updated = await updateAdminUser(user.id, !user.is_active);
      setUsers((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Kullanıcı güncellenemedi.');
    } finally {
      setPendingAction(null);
    }
  };

  const handleReportStatus = async (report: AdminReport, status: AdminReport['status']) => {
    setActionError(null);
    setPendingAction(`report-${report.id}`);
    try {
      const updated = await updateAdminReport(report.id, status);
      setReports((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Rapor güncellenemedi.');
    } finally {
      setPendingAction(null);
    }
  };

  const pendingReports = reports.filter((report) => report.status === 'pending').length;

  return (
    <main className="admin-page">
      <header className="admin-header">
        <div>
          <span className="admin-page__eyebrow">ReMarket operasyonları</span>
          <h1>Yönetim paneli</h1>
          <p>İlan, kullanıcı ve bildirimleri tek çalışma alanından incele.</p>
        </div>
        <button
          className="admin-button"
          type="button"
          onClick={() => { setRefreshing(true); setRefreshKey((key) => key + 1); }}
          disabled={refreshing}
        >
          {refreshing ? 'Yenileniyor...' : '↻ Verileri yenile'}
        </button>
      </header>
      <div className="admin-layout">
        <AdminSidebar activeSection={activeSection} pendingReports={pendingReports} onSectionChange={handleSectionChange} />
        <section className="admin-content">
          {activeSection === 'overview' && (
            <AdminOverview
              products={products}
              users={users}
              reports={reports}
              errors={errors}
              loading={loading}
              actionError={actionError}
              onOpenListings={() => handleSectionChange('listings')}
            />
          )}
          {activeSection === 'listings' && (
            <AdminListings
              products={visibleProducts}
              users={users}
              search={search}
              error={errors.products ?? null}
              actionError={actionError}
              pendingAction={pendingAction}
              onSearchChange={setSearch}
              onToggle={handleProductToggle}
            />
          )}
          {activeSection === 'users' && (
            <AdminUsers
              users={visibleUsers}
              search={search}
              error={errors.users ?? null}
              actionError={actionError}
              pendingAction={pendingAction}
              onSearchChange={setSearch}
              onToggle={handleUserToggle}
            />
          )}
          {activeSection === 'reports' && (
            <AdminReports
              reports={visibleReports}
              search={search}
              error={errors.reports ?? null}
              actionError={actionError}
              pendingAction={pendingAction}
              onSearchChange={setSearch}
              onStatusChange={handleReportStatus}
            />
          )}
        </section>
      </div>
    </main>
  );
};
