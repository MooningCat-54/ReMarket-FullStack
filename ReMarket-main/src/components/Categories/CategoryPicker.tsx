import React, { useState } from 'react';
import { getCategoryLabel, PRODUCT_CATEGORIES } from '../../data/categories';
import './CategoryPicker.css';

interface CategoryPickerProps {
  value: string;
  onChange: (value: string) => void;
  categories?: string[];
  id?: string;
}

const CATEGORY_GROUPS = ['Bilgisayar', 'Küçük ev aletleri', 'Elektronik'];

export const CategoryPicker: React.FC<CategoryPickerProps> = ({
  value,
  onChange,
  categories,
  id
}) => {
  const selectedCategory = PRODUCT_CATEGORIES.find((category) => category.value === value);
  const [expandedGroup, setExpandedGroup] = useState<string | null>(selectedCategory?.group ?? null);
  const availableCategories = categories
    ? PRODUCT_CATEGORIES.filter((category) => categories.includes(category.value))
    : PRODUCT_CATEGORIES;
  const legacyCategories = categories?.filter(
    (category) => !PRODUCT_CATEGORIES.some((item) => item.value === category)
  ) ?? [];

  const sectionsForGroup = (group: string) => [...new Set(
    availableCategories
      .filter((category) => category.group === group)
      .map((category) => category.section)
  )];

  return (
    <div className="category-picker" id={id}>
      {value && (
        <div className="category-picker__selection">
          <span className="category-picker__selection-label">Seçili kategori</span>
          <strong>{getCategoryLabel(value)}</strong>
          <button type="button" onClick={() => onChange('')} aria-label="Seçili kategoriyi kaldır">×</button>
        </div>
      )}

      <div className="category-picker__groups">
        {CATEGORY_GROUPS.map((group) => {
          const groupCategories = availableCategories.filter((category) => category.group === group);
          const isExpanded = expandedGroup === group;

          return (
            <section className={`category-picker__group${isExpanded ? ' category-picker__group--expanded' : ''}`} key={group}>
              <button
                className="category-picker__group-trigger"
                type="button"
                aria-expanded={isExpanded}
                onClick={() => setExpandedGroup(isExpanded ? null : group)}
              >
                <span className="category-picker__group-icon" aria-hidden="true">
                  {group === 'Bilgisayar' ? '⌘' : group === 'Küçük ev aletleri' ? '⌂' : '◇'}
                </span>
                <span className="category-picker__group-copy">
                  <strong>{group}</strong>
                  <small>{groupCategories.length} kategori</small>
                </span>
                <span className="category-picker__group-arrow" aria-hidden="true">{isExpanded ? '−' : '+'}</span>
              </button>

              {isExpanded && (
                <div className="category-picker__options">
                  {sectionsForGroup(group).map((section) => (
                    <details
                      className="category-picker__section"
                      key={section}
                      open={selectedCategory?.group === group && selectedCategory.section === section}
                    >
                      <summary>{section}</summary>
                      <div className="category-picker__section-options">
                        {groupCategories
                          .filter((category) => category.section === section)
                          .map((category) => (
                            <button
                              className={`category-picker__option${value === category.value ? ' category-picker__option--selected' : ''}`}
                              type="button"
                              key={category.value}
                              aria-pressed={value === category.value}
                              onClick={() => onChange(category.value)}
                            >
                              <span>{category.label}</span>
                              <span className="category-picker__option-check" aria-hidden="true">
                                {value === category.value ? '✓' : ''}
                              </span>
                            </button>
                          ))}
                      </div>
                    </details>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {legacyCategories.length > 0 && (
        <details className="category-picker__legacy">
          <summary>Diğer mevcut kategoriler ({legacyCategories.length})</summary>
          <div className="category-picker__section-options">
            {legacyCategories.map((category) => (
              <button
                className={`category-picker__option${value === category ? ' category-picker__option--selected' : ''}`}
                type="button"
                key={category}
                aria-pressed={value === category}
                onClick={() => onChange(category)}
              >
                <span>{getCategoryLabel(category)}</span>
                <span className="category-picker__option-check" aria-hidden="true">
                  {value === category ? '✓' : ''}
                </span>
              </button>
            ))}
          </div>
        </details>
      )}
    </div>
  );
};
