import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import type { DashboardView } from "./dashboardTypes";
import "./Sidebar.css";

interface SidebarProps {
  activeView: DashboardView;
  onViewChange: (view: DashboardView) => void;
  listingCount: number;
  favoriteCount: number;
  followingCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onViewChange,
  listingCount,
  favoriteCount,
  followingCount,
}) => {
    const { user: profile } = useAuth();
    const userName = profile?.full_name?.trim() || profile?.username?.trim() || 'Hesabım';
    const profilePath = profile?.is_corporate ? `/profile/${profile.id}` : "/profile";
    
    const initials = userName
      .split(' ')
      .map(part => part[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);

    return(
        <aside className="dash-sidebar">
        <div className="dash-sidebar__profile">
          <div className="dash-sidebar__avatar">{initials}</div>
          <div>
            <h4 className="dash-sidebar__name">{userName}</h4>
            <span className="dash-sidebar__type">ReMarket üyesi</span>
          </div>
        </div>

        <nav className="dash-sidebar__nav">
          <h3 className="dash-sidebar__nav-heading">Senin Faaliyetlerin</h3>
          <ul className="dash-sidebar__nav-list">
            <li>
              <button
                className={`dash-sidebar__nav-item${activeView === 'listings' ? ' dash-sidebar__nav-item--active' : ''}`}
                type="button"
                aria-current={activeView === 'listings' ? 'page' : undefined}
                onClick={() => onViewChange('listings')}
              >
              <div className="dash-sidebar__item-text">
                <span>İlanlarım</span>
                <span className="dash-sidebar__item-count">{listingCount}</span>
              </div>
              </button>
            </li>
            <li>
              <button
                className={`dash-sidebar__nav-item${activeView === 'favorites' ? ' dash-sidebar__nav-item--active' : ''}`}
                type="button"
                aria-current={activeView === 'favorites' ? 'page' : undefined}
                onClick={() => onViewChange('favorites')}
              >
                <div className="dash-sidebar__item-text">
                  <span>Favorilerim</span>
                  <span className="dash-sidebar__item-count">{favoriteCount}</span>
                </div>
              </button>
            </li>
            <li>
              <button
                className={`dash-sidebar__nav-item${activeView === 'following' ? ' dash-sidebar__nav-item--active' : ''}`}
                type="button"
                aria-current={activeView === 'following' ? 'page' : undefined}
                onClick={() => onViewChange('following')}
              >
                <div className="dash-sidebar__item-text">
                  <span>Takip ettiklerim</span>
                  <span className="dash-sidebar__item-count">{followingCount}</span>
                </div>
              </button>
            </li>
          </ul>

          <h3 className="dash-sidebar__nav-heading">Keşfet</h3>
          <ul className="dash-sidebar__nav-simple">
            <li><Link to="/marketplace">Piyasadaki ilanlar</Link></li>
            <li><Link to="/create">Yeni ilan oluştur</Link></li>
            <li><Link to={profilePath}>{profile?.is_corporate ? "Mağazam" : "Profilim"}</Link></li>
          </ul>
        </nav>
      </aside>
    );
};