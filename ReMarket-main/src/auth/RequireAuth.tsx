import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './useAuth';

interface RequireAuthProps {
  children: React.ReactElement;
  /** Yalnızca belirtilen rol erişebilir. */
  role?: 'admin';
  /** Yalnızca kurumsal hesaplar erişebilir. */
  corporateOnly?: boolean;
}

/**
 * Route koruması. NOT: Bu yalnızca kullanıcı deneyimidir (yetkisiz sayfayı hiç göstermemek).
 * Güvenlik sınırı SUNUCUDADIR: korunan verilerin tamamı API'de oturum + rol ile yeniden doğrulanır.
 */
export const RequireAuth: React.FC<RequireAuthProps> = ({ children, role, corporateOnly }) => {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <main className="auth-loading" role="status" aria-live="polite">Oturum doğrulanıyor…</main>;
  }
  if (!user) {
    return <Navigate to="/auth" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }
  // Yetkisiz kullanıcıya sayfanın varlığı belli edilmez: ana sayfaya yönlendirilir.
  if (role === 'admin' && user.role !== 'admin') return <Navigate to="/" replace />;
  if (corporateOnly && !user.is_corporate) return <Navigate to="/dashboard" replace />;
  return children;
};
