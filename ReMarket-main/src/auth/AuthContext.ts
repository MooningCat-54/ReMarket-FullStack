import { createContext } from 'react';
import type { AuthUser, LoginCredentials } from '../services/api';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

export interface AuthContextValue {
  /** Sunucunun doğruladığı oturum sahibi. Kimlik/rol için TEK doğruluk kaynağı. */
  user: AuthUser | null;
  status: AuthStatus;
  /** Yalnızca arayüzü şekillendirmek içindir; asıl yetki kontrolü her istekte SUNUCUDA yapılır. */
  isAdmin: boolean;
  isCorporate: boolean;
  login: (credentials: LoginCredentials) => Promise<AuthUser>;
  logout: () => Promise<void>;
  /** Profil/şifre değişikliği sonrası oturum sahibinin bilgilerini günceller. */
  replaceUser: (user: AuthUser) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
