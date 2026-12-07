import React from "react";
import type { MarketplaceFilters } from "../../pages/Marketplace/FilterModal";
import { getCategoryLabel, getCategorySpecifications } from "../../data/categories";
import "./Filterbar.css";

interface FilterbarProps {
  filters: MarketplaceFilters;
  activeFilterCount: number;
  open: () => void;
  onRemoveCategory: () => void;
  onRemoveMinimum: () => void;
  onRemoveMaximum: () => void;
  onRemoveCondition: () => void;
  onRemoveSpecification: (name: string) => void;
  onClear: () => void;
}

export const Filterbar: React.FC<FilterbarProps> = ({
  filters,
  activeFilterCount,
  open,
  onRemoveCategory,
  onRemoveMinimum,
  onRemoveMaximum,
  onRemoveCondition,
  onRemoveSpecification,
  onClear
}) => {
  return (
    <aside className="sidebar-glass">
      <button className="sidebar-glass__filter-button" type="button" onClick={open}>
        <span aria-hidden="true">⚙</span>
        Filtreleri düzenle
        {activeFilterCount > 0 && (
          <span className="sidebar-glass__filter-count">{activeFilterCount}</span>
        )}
      </button>

      <div className="sidebar-glass__filters">
        <div className="sidebar-glass__filter-heading">
          <h2 className="sidebar-glass__title">Aktif filtreler</h2>
          {activeFilterCount > 0 && (
            <button className="sidebar-glass__clear" type="button" onClick={onClear}>
              Temizle
            </button>
          )}
        </div>

        {activeFilterCount > 0 ? (
          <div className="sidebar-glass__tag-group">
            {filters.category && (
              <span className="sidebar-glass__active-tag">
                {getCategoryLabel(filters.category)}
                <button className="sidebar-glass__tag-remove" onClick={onRemoveCategory} aria-label={`${filters.category} filtresini kaldır`}>
                  ×
                </button>
              </span>
            )}
            {filters.minPrice !== '' && (
              <span className="sidebar-glass__active-tag">
                Min. {Number(filters.minPrice).toLocaleString('tr-TR')} ₺
                <button className="sidebar-glass__tag-remove" onClick={onRemoveMinimum} aria-label="Minimum fiyat filtresini kaldır">×</button>
              </span>
            )}
            {filters.maxPrice !== '' && (
              <span className="sidebar-glass__active-tag">
                Maks. {Number(filters.maxPrice).toLocaleString('tr-TR')} ₺
                <button className="sidebar-glass__tag-remove" onClick={onRemoveMaximum} aria-label="Maksimum fiyat filtresini kaldır">×</button>
              </span>
            )}
            {filters.condition !== 'all' && (
              <span className="sidebar-glass__active-tag">
                {filters.condition === 'new' ? 'Sıfır ürün' : 'İkinci el'}
                <button className="sidebar-glass__tag-remove" onClick={onRemoveCondition} aria-label="Ürün durumu filtresini kaldır">×</button>
              </span>
            )}
            {Object.entries(filters.specifications).map(([name, value]) => {
              if (!value) return null;
              const label = getCategorySpecifications(filters.category).find((field) => field.name === name)?.label ?? name;
              return (
                <span className="sidebar-glass__active-tag" key={name}>
                  {label}: {value}
                  <button
                    className="sidebar-glass__tag-remove"
                    onClick={() => onRemoveSpecification(name)}
                    aria-label={`${label} filtresini kaldır`}
                  >
                    ×
                  </button>
                </span>
              );
            })}
          </div>
        ) : (
          <p className="sidebar-glass__empty">Henüz filtre seçmedin.</p>
        )}
      </div>
    </aside>
  );
};
