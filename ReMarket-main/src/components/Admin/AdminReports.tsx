import React from 'react';
import type { AdminReport } from '../../services/api';
import { formatDate } from '../../utils/formatDate';

interface Props {
  reports: AdminReport[];
  search: string;
  error: string | null;
  actionError: string | null;
  pendingAction: string | null;
  onSearchChange: (value: string) => void;
  onStatusChange: (report: AdminReport, status: AdminReport['status']) => void;
}

export const AdminReports: React.FC<Props> = ({
  reports, search, error, actionError, pendingAction, onSearchChange, onStatusChange,
}) => {
  const pendingReports = reports.filter((report) => report.status === 'pending').length;
  return (
    <>
      <div className="admin-section-heading">
        <div><span className="admin-page__eyebrow">Topluluk güvenliği</span><h2>Raporlar <span>{pendingReports} bekliyor</span></h2></div>
        <label className="admin-search"><span className="sr-only">Rapor ara</span><input value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Sebep veya hedef ID ara" /></label>
      </div>
      {actionError && <p className="admin-feedback admin-feedback--error" role="alert">{actionError}</p>}
      {error ? <p className="admin-empty admin-empty--error" role="alert">{error}</p> : (
        <div className="admin-report-list">
          {reports.map((report) => (
            <article className="admin-report" key={report.id}>
              <div className="admin-report__main">
                <div className="admin-report__topline">
                  <span className="admin-report__type">{report.target_type === 'product' ? 'İlan' : 'Kullanıcı'} #{report.target_id}</span>
                  <span className={`admin-status admin-status--${report.status}`}>
                    {report.status === 'pending' ? 'İnceleme bekliyor' : report.status === 'reviewed' ? 'İncelendi' : 'Kapatıldı'}
                  </span>
                </div>
                <p>{report.reason}</p>
                <small>Raporlayan #{report.reporter_id} · {formatDate(report.created_at)}</small>
              </div>
              {report.status === 'pending' && (
                <div className="admin-report__actions">
                  <button type="button" disabled={pendingAction !== null} onClick={() => onStatusChange(report, 'reviewed')}>
                    {pendingAction === `report-${report.id}` ? 'Kaydediliyor...' : 'İncelendi'}
                  </button>
                  <button type="button" disabled={pendingAction !== null} onClick={() => onStatusChange(report, 'dismissed')}>Kapat</button>
                </div>
              )}
            </article>
          ))}
          {reports.length === 0 && <p className="admin-empty">İncelenecek rapor yok.</p>}
        </div>
      )}
    </>
  );
};
