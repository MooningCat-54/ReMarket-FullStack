import React from 'react';
import { getCategoryLabel, getCategorySpecifications } from '../../data/categories';
import './CategorySpecifications.css';

interface CategorySpecificationsProps {
  category: string;
  values: Record<string, string>;
  onChange: (name: string, value: string) => void;
}

export const CategorySpecifications: React.FC<CategorySpecificationsProps> = ({
  category,
  values,
  onChange
}) => {
  const fields = getCategorySpecifications(category);

  if (fields.length === 0) return null;

  return (
    <section className="category-specifications" aria-labelledby="category-specifications-title">
      <header className="category-specifications__header">
        <div>
          <span className="category-specifications__eyebrow">Kategoriye göre</span>
          <h2 className="category-specifications__title" id="category-specifications-title">
            {getCategoryLabel(category)} özellikleri
          </h2>
        </div>
        <span className="category-specifications__optional">İsteğe bağlı</span>
      </header>

      <div className="category-specifications__grid">
        {fields.map((field) => (
          <label className="category-specifications__field" key={field.name}>
            <span className="category-specifications__label">{field.label}</span>
            {field.type === 'select' ? (
              <select
                className="input-base category-specifications__control"
                value={values[field.name] || ''}
                onChange={(event) => onChange(field.name, event.target.value)}
              >
                <option value="">Seçiniz</option>
                {field.options?.map((option) => (
                  <option value={option} key={option}>{option}</option>
                ))}
              </select>
            ) : (
              <input
                className="input-base category-specifications__control"
                type="text"
                value={values[field.name] || ''}
                placeholder={field.placeholder}
                onChange={(event) => onChange(field.name, event.target.value)}
              />
            )}
          </label>
        ))}
      </div>
    </section>
  );
};
