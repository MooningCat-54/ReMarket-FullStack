import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import './Navbar.css';

interface NavbarSearchProps {
  initialQuery: string;
  onSearch: (query: string) => void;
}

interface AccessibilityPreferences {
  largeText: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
}

const ACCESSIBILITY_PREFERENCES_KEY = 'remarket_accessibility_preferences';
const DEFAULT_ACCESSIBILITY_PREFERENCES: AccessibilityPreferences = {
  largeText: false,
  highContrast: false,
  reducedMotion: false,
};

function readAccessibilityPreferences(): AccessibilityPreferences {
  try {
    const stored = localStorage.getItem(ACCESSIBILITY_PREFERENCES_KEY);
    if (!stored) return DEFAULT_ACCESSIBILITY_PREFERENCES;
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_ACCESSIBILITY_PREFERENCES;

    return {
      largeText: 'largeText' in parsed && parsed.largeText === true,
      highContrast: 'highContrast' in parsed && parsed.highContrast === true,
      reducedMotion: 'reducedMotion' in parsed && parsed.reducedMotion === true,
    };
  } catch {
    return DEFAULT_ACCESSIBILITY_PREFERENCES;
  }
}

interface AccessibilityToggleProps {
  label: string;
  description: string;
  pressed: boolean;
  onClick: () => void;
}

const NavbarAccessibilityToggle: React.FC<AccessibilityToggleProps> = ({
  label,
  description,
  pressed,
  onClick,
}) => (
  <button
    className="navbar__accessibility-theme"
    type="button"
    aria-pressed={pressed}
    onClick={onClick}
  >
    <span className="navbar__accessibility-theme-icon" aria-hidden="true">{pressed ? '✓' : '○'}</span>
    <span className="navbar__accessibility-theme-copy">
      <strong>{label}</strong>
      <small>{description}</small>
    </span>
  </button>
);

const NavbarSearch: React.FC<NavbarSearchProps> = ({ initialQuery, onSearch }) => {
  const [query, setQuery] = useState(initialQuery);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearch(query);
  };

  return (
    <form className="navbar__search" onSubmit={handleSubmit} role="search">
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Ürün, marka veya kategori ara"
        className="navbar__search-input"
        aria-label="Piyasada ara"
      />
      <button className="navbar__search-btn" type="submit" aria-label="Ara">⌕</button>
    </form>
  );
};

export const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [accessibilityOpen, setAccessibilityOpen] = useState(false);
  const [accessibilityPreferences, setAccessibilityPreferences] = useState(readAccessibilityPreferences);
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    localStorage.getItem('remarket_theme') === 'light' ? 'light' : 'dark',
  );
  // Kimlik ve rol artık localStorage'dan değil, sunucunun doğruladığı oturumdan gelir.
  const { user: currentProfile, logout } = useAuth();
  const isSignedIn = currentProfile !== null;
  const displayUserName = currentProfile?.full_name?.trim() || currentProfile?.username?.trim() || 'Hesabım';
  const profilePath = currentProfile?.is_corporate && currentProfile.id
    ? `/profile/${currentProfile.id}`
    : '/profile';
  const accountRef = useRef<HTMLDivElement>(null);
  const accessibilityRef = useRef<HTMLDivElement>(null);
  const accessibilityTriggerRef = useRef<HTMLButtonElement>(null);
  const userInitial = displayUserName.charAt(0).toLocaleUpperCase('tr-TR');
  const isAccountActive = ['/dashboard', '/profile', '/settings', '/store-management']
    .some((path) => location.pathname === path || location.pathname.startsWith(`${path}/`));
  const closeMenu = () => {
    setMenuOpen(false);
    setAccountMenuOpen(false);
    setAccessibilityOpen(false);
  };

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('remarket_theme', theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.textSize = accessibilityPreferences.largeText ? 'large' : 'normal';
    root.dataset.contrast = accessibilityPreferences.highContrast ? 'high' : 'normal';
    root.dataset.motion = accessibilityPreferences.reducedMotion ? 'reduced' : 'normal';
    localStorage.setItem(ACCESSIBILITY_PREFERENCES_KEY, JSON.stringify(accessibilityPreferences));
  }, [accessibilityPreferences]);

  useEffect(() => {
    if (accessibilityOpen) {
      accessibilityRef.current?.querySelector<HTMLButtonElement>('.navbar__accessibility-theme')?.focus();
    }
  }, [accessibilityOpen]);

  useEffect(() => {
    if (!accountMenuOpen && !accessibilityOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !accountRef.current?.contains(event.target)) {
        setAccountMenuOpen(false);
      }
      if (event.target instanceof Node && !accessibilityRef.current?.contains(event.target)) {
        setAccessibilityOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (accessibilityOpen) {
          setAccessibilityOpen(false);
          accessibilityTriggerRef.current?.focus();
        }
        if (accountMenuOpen) setAccountMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accessibilityOpen, accountMenuOpen]);

  const handleSearch = (query: string) => {
    const trimmedQuery = query.trim();
    navigate(trimmedQuery ? `/marketplace?q=${encodeURIComponent(trimmedQuery)}` : '/marketplace');
    closeMenu();
  };

  const handleLogout = async () => {
    closeMenu();
    await logout(); // sunucuda refresh token iptal edilir, çerezler temizlenir
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="navbar__container">
        <Link
          className="navbar__logo"
          to={isSignedIn ? '/dashboard' : '/'}
          aria-label={isSignedIn ? 'ReMarket hesabım' : 'ReMarket ana sayfa'}
          onClick={closeMenu}
        >
          <span>ReMarket</span>
        </Link>

        <NavbarSearch
          key={`${location.pathname}${location.search}`}
          initialQuery={new URLSearchParams(location.search).get('q') || ''}
          onSearch={handleSearch}
        />

        <button
          className={`navbar__menu-toggle${menuOpen ? ' navbar__menu-toggle--open' : ''}`}
          type="button"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Menüyü kapat' : 'Menüyü aç'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span></span><span></span><span></span>
        </button>

        <nav className={`navbar__actions${menuOpen ? ' navbar__actions--open' : ''}`} aria-label="Ana navigasyon">
          <NavLink
            onClick={closeMenu}
            className={({ isActive }) => `navbar__link${isActive ? ' navbar__link--active' : ''}`}
            to="/marketplace"
          >
            İlanları keşfet
          </NavLink>
          {isSignedIn && (
            <NavLink
              onClick={closeMenu}
              className={({ isActive }) => `navbar__link${isActive ? ' navbar__link--active' : ''}`}
              to="/messages"
            >
              Mesajlar
            </NavLink>
          )}
          {isSignedIn ? (
            <div className="navbar__account" ref={accountRef}>
              <button
                className={`navbar__account-trigger${isAccountActive ? ' navbar__account-trigger--active' : ''}`}
                type="button"
                aria-expanded={accountMenuOpen}
                aria-haspopup="true"
                aria-controls="navbar-account-menu"
                onClick={() => setAccountMenuOpen((open) => !open)}
              >
                <span className="navbar__avatar" aria-hidden="true">{userInitial}</span>
                <span className="navbar__account-name">{displayUserName}</span>
                <span className="navbar__account-chevron" aria-hidden="true">⌄</span>
              </button>
              {accountMenuOpen && (
                <div className="navbar__account-menu" id="navbar-account-menu">
                  <div className="navbar__account-heading">
                    <span className="navbar__avatar navbar__avatar--large" aria-hidden="true">{userInitial}</span>
                    <span>
                      <strong>{displayUserName}</strong>
                      <small>ReMarket hesabı</small>
                    </span>
                  </div>
                  <NavLink className="navbar__account-link" onClick={closeMenu} to="/dashboard">İlanlarım</NavLink>
                  <NavLink className="navbar__account-link" onClick={closeMenu} to="/dashboard?view=favorites">Favorilerim</NavLink>
                  <NavLink className="navbar__account-link" onClick={closeMenu} to="/dashboard?view=following">Takip ettiklerim</NavLink>
                  <NavLink className="navbar__account-link" onClick={closeMenu} to={profilePath}>
                    {currentProfile?.is_corporate ? 'Mağazam' : 'Profilim'}
                  </NavLink>
                  {currentProfile?.is_corporate && (
                    <NavLink className="navbar__account-link" onClick={closeMenu} to="/store-management">Mağaza yönetimi</NavLink>
                  )}
                  <NavLink className="navbar__account-link" onClick={closeMenu} to="/settings">Ayarlar</NavLink>
                  <button className="navbar__account-logout" type="button" onClick={() => void handleLogout()}>Çıkış yap</button>
                </div>
              )}
            </div>
          ) : (
            <button className="navbar__login" type="button" onClick={() => { navigate('/auth'); closeMenu(); }}>
              Giriş yap
            </button>
          )}
          <button
            className="navbar__create-button"
            type="button"
            onClick={() => { navigate(isSignedIn ? '/create' : '/auth'); closeMenu(); }}
          >
            <span aria-hidden="true">＋</span> İlan oluştur
          </button>
          <div className="navbar__accessibility" ref={accessibilityRef}>
            <button
              className="navbar__accessibility-trigger"
              ref={accessibilityTriggerRef}
              type="button"
              aria-label="Erişilebilirlik seçenekleri"
              aria-expanded={accessibilityOpen}
              aria-haspopup="dialog"
              aria-controls="navbar-accessibility-menu"
              onClick={() => setAccessibilityOpen((open) => !open)}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" focusable="false">
                <circle cx="12" cy="4.5" r="2" />
                <path d="M4.5 8.5h15M12 8.5v5m0 0-4.5 6m4.5-6 4.5 6M7.5 8.5 9 13.5h6l1.5-5" />
              </svg>
            </button>
            {accessibilityOpen && (
              <section
                className="navbar__accessibility-menu"
                id="navbar-accessibility-menu"
                role="dialog"
                aria-label="Erişilebilirlik seçenekleri"
              >
                <strong className="navbar__accessibility-title">Erişilebilirlik</strong>
                <p>Görünüm tercihleri · Bu cihazda kaydedilir</p>
                <button
                  className="navbar__accessibility-theme"
                  type="button"
                  onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
                >
                  <span className="navbar__accessibility-theme-icon" aria-hidden="true">
                    {theme === 'dark' ? '☼' : '☾'}
                  </span>
                  <span className="navbar__accessibility-theme-copy">
                    <strong>{theme === 'dark' ? 'Aydınlık tema' : 'Koyu tema'}</strong>
                    <small>Şu an: {theme === 'dark' ? 'Koyu' : 'Aydınlık'}</small>
                  </span>
                  <span className="navbar__accessibility-theme-arrow" aria-hidden="true">→</span>
                </button>
                <NavbarAccessibilityToggle
                  label="Büyük yazı"
                  description={accessibilityPreferences.largeText ? 'Açık' : 'Kapalı'}
                  pressed={accessibilityPreferences.largeText}
                  onClick={() => setAccessibilityPreferences((current) => ({
                    ...current,
                    largeText: !current.largeText,
                  }))}
                />
                <NavbarAccessibilityToggle
                  label="Yüksek kontrast"
                  description={accessibilityPreferences.highContrast ? 'Açık' : 'Kapalı'}
                  pressed={accessibilityPreferences.highContrast}
                  onClick={() => setAccessibilityPreferences((current) => ({
                    ...current,
                    highContrast: !current.highContrast,
                  }))}
                />
                <NavbarAccessibilityToggle
                  label="Hareketi azalt"
                  description={accessibilityPreferences.reducedMotion ? 'Açık' : 'Kapalı'}
                  pressed={accessibilityPreferences.reducedMotion}
                  onClick={() => setAccessibilityPreferences((current) => ({
                    ...current,
                    reducedMotion: !current.reducedMotion,
                  }))}
                />
              </section>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
};
