import React, { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { GlassInput } from '../../components/ui/GlassInput';
import { CategoryPicker } from '../../components/Categories/CategoryPicker';
import { CategorySpecifications } from '../../components/Categories/CategorySpecifications';
import { getCategorySpecifications } from '../../data/categories';
import { CONDITION_FILTER_OPTIONS, type ConditionFilter } from '../../data/listingCondition';
import './FilterModal.css';

export interface MarketplaceFilters {
  category: string;
  minPrice: string;
  maxPrice: string;
  condition: ConditionFilter;
  specifications: Record<string, string>;
}

interface FilterModalProps {
  categories: string[];
  initialFilters: MarketplaceFilters;
  onClose: () => void;
  onApply: (filters: MarketplaceFilters) => void;
}

export const FilterModal: React.FC<FilterModalProps> = ({
  categories,
  initialFilters,
  onClose,
  onApply
}) => {
  const [draftFilters, setDraftFilters] = useState(initialFilters);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const applyFilters = () => {
    onApply(draftFilters);
    onClose();
  };

  const clearDraftFilters = () => {
    setDraftFilters({ category: '', minPrice: '', maxPrice: '', condition: 'all', specifications: {} });
  };

  return (
    <div className="modal-overlay" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section
        className="glass-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="marketplace-filter-title"
      >
        <header className="modal-header">
          <div>
            <span className="modal-header__eyebrow">Piyasayı daralt</span>
            <h2 className="modal-header__title" id="marketplace-filter-title">Filtreler</h2>
          </div>
          <button className="btn-close" type="button" onClick={onClose} aria-label="Kapat">×</button>
        </header>

        <div className="modal-body marketplace-filter__body">
          <div className="marketplace-filter__group">
            <span className="marketplace-filter__label">Kategori</span>
            <CategoryPicker
              value={draftFilters.category}
              categories={categories}
              onChange={(category) => setDraftFilters((current) => ({
                ...current,
                category,
                specifications: category === current.category ? current.specifications : {}
              }))}
            />
          </div>

          <fieldset className="marketplace-filter__group">
            <legend className="marketplace-filter__label">Ürün durumu</legend>
            <div className="marketplace-condition__options" role="group" aria-label="Ürün durumuna göre filtrele">
              {CONDITION_FILTER_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  className={`marketplace-condition__option${draftFilters.condition === option.value ? ' marketplace-condition__option--active' : ''}`}
                  type="button"
                  aria-pressed={draftFilters.condition === option.value}
                  onClick={() => setDraftFilters((current) => ({
                    ...current,
                    condition: option.value,
                  }))}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </fieldset>

          {draftFilters.category && getCategorySpecifications(draftFilters.category).length > 0 && (
            <div className="marketplace-filter__group">
              <span className="marketplace-filter__label">Ürün özellikleri</span>
              <CategorySpecifications
                category={draftFilters.category}
                values={draftFilters.specifications}
                onChange={(name, value) => setDraftFilters((current) => ({
                  ...current,
                  specifications: { ...current.specifications, [name]: value }
                }))}
              />
            </div>
          )}

          <fieldset className="marketplace-filter__group">
            <legend className="marketplace-filter__label">Fiyat aralığı</legend>
            <div className="marketplace-filter__price-fields">
              <label>
                <span>En az (₺)</span>
                <GlassInput
                  type="number"
                  min="0"
                  placeholder="0"
                  value={draftFilters.minPrice}
                  onChange={(event) => setDraftFilters((current) => ({ ...current, minPrice: event.target.value }))}
                />
              </label>
              <label>
                <span>En fazla (₺)</span>
                <GlassInput
                  type="number"
                  min="0"
                  placeholder="Sınır yok"
                  value={draftFilters.maxPrice}
                  onChange={(event) => setDraftFilters((current) => ({ ...current, maxPrice: event.target.value }))}
                />
              </label>
            </div>
            {draftFilters.minPrice !== '' && draftFilters.maxPrice !== ''
              && Number(draftFilters.minPrice) > Number(draftFilters.maxPrice) && (
                <p className="marketplace-filter__validation" role="alert">
                  En düşük fiyat, en yüksek fiyattan fazla olamaz.
                </p>
              )}
          </fieldset>
        </div>

        <footer className="modal-footer">
          <Button variant="ghost" type="button" onClick={clearDraftFilters}>Temizle</Button>
          <Button
            variant="primary"
            type="button"
            disabled={draftFilters.minPrice !== '' && draftFilters.maxPrice !== ''
              && Number(draftFilters.minPrice) > Number(draftFilters.maxPrice)}
            onClick={applyFilters}
          >
            Sonuçları göster
          </Button>
        </footer>
      </section>
    </div>
  );
};
