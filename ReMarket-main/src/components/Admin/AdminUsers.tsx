import React from 'react';
import type { AdminUser } from '../../services/api';
import { formatDate } from '../../utils/formatDate';

interface Props {
  users: AdminUser[];
  search: string;
  error: string | null;
  actionError: string | null;
  pendingAction: string | null;
  onSearchChange: (value: string) => void;
  onToggle: (user: AdminUser) => void;
}

export const AdminUsers: React.FC<Props> = ({
  users, search, error, actionError, pendingAction, onSearchChange, onToggle,
}) => (
  <>
    <div className="admin-section-heading">
      <div><span className="admin-page__eyebrow">Hesap denetimi</span><h2>Kullanıcılar <span>{users.length}</span></h2></div>
      <label className="admin-search"><span className="sr-only">Kullanıcı ara</span><input value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Ad, e-posta veya ID ara" /></label>
    </div>
    {actionError && <p className="admin-feedback admin-feedback--error" role="alert">{actionError}</p>}
    {error ? <p className="admin-empty admin-empty--error" role="alert">{error}</p> : (
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>Kullanıcı</th><th>Hesap</th><th>Kayıt tarihi</th><th>Durum</th><th>İşlem</th></tr></thead>
          <tbody>{users.map((user) => (
            <tr key={user.id}>
              <td><strong>{user.full_name}</strong><small>@{user.username} · {user.email}</small></td>
              <td>{user.is_corporate ? 'Kurumsal' : 'Bireysel'}</td><td>{formatDate(user.created_at)}</td>
              <td><span className={`admin-status${user.is_active ? ' admin-status--active' : ' admin-status--paused'}`}>{user.is_active ? 'Aktif' : 'Durduruldu'}</span></td>
              <td><button className="admin-row-action" type="button" disabled={pendingAction !== null} onClick={() => onToggle(user)}>
                {pendingAction === `user-${user.id}` ? 'Kaydediliyor...' : user.is_active ? 'Hesabı durdur' : 'Hesabı aç'}
              </button></td>
            </tr>
          ))}</tbody>
        </table>
        {users.length === 0 && <p className="admin-empty">Kullanıcı verisi yok veya eşleşme bulunamadı.</p>}
      </div>
    )}
  </>
);
