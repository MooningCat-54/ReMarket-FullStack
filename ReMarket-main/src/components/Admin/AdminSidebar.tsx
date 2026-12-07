import React from 'react';

export type AdminSection = 'overview' | 'listings' | 'users' | 'reports';

interface AdminSidebarProps {
  activeSection: AdminSection;
  pendingReports: number;
  onSectionChange: (section: AdminSection) => void;
}

const SECTION_LABELS: Record<AdminSection, string> = {
  overview: 'Genel bakış',
  listings: 'İlanlar',
  users: 'Kullanıcılar',
  reports: 'Raporlar',
};

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  activeSection,
  pendingReports,
  onSectionChange,
}) => (
  <aside className="admin-sidebar">
    <span className="admin-sidebar__label">Çalışma alanı</span>
    <nav aria-label="Yönetim bölümleri">
      {(Object.keys(SECTION_LABELS) as AdminSection[]).map((section) => (
        <button
          className={`admin-sidebar__link${activeSection === section ? ' admin-sidebar__link--active' : ''}`}
          key={section}
          type="button"
          aria-current={activeSection === section ? 'page' : undefined}
          onClick={() => onSectionChange(section)}
        >
          <span>{SECTION_LABELS[section]}</span>
          {section === 'reports' && pendingReports > 0 && (
            <span className="admin-sidebar__count">{pendingReports}</span>
          )}
        </button>
      ))}
    </nav>
  </aside>
);
