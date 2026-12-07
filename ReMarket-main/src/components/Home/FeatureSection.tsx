import React from 'react';
import { Link } from 'react-router-dom';
import './FeatureSection.css';

const SOLUTIONS = [
  {
    icon: '⌕',
    label: 'Ürün kataloğu',
    title: 'Aynı modeli kolayca bul',
    description: 'Marka ve modelini eşleştir; aynı ürünün ilanlarını bir arada keşfet.',
  },
  {
    icon: '↗',
    label: 'Fiyat geçmişi',
    title: 'Gerçek satışlara göz at',
    description: 'Kabul edilmiş tekliflerden oluşan fiyat geçmişiyle daha bilinçli karar ver.',
  },
  {
    icon: '✉',
    label: 'Doğrudan iletişim',
    title: 'Satıcıyla konuş',
    description: 'İlan üzerinden mesajlaş, ürün ve alışveriş detaylarını netleştir.',
  },
];

export const FeatureSection: React.FC = () => (
  <section className="feature-section" id="remarket-cozumleri">
    <div className="feature-section__inner">
      <header className="feature-section__intro">
        <span className="feature-section__eyebrow">Daha bilinçli alışveriş</span>
        <h2 className="feature-section__title">İlanın ötesini gör.</h2>
        <p className="feature-section__desc">
          ReMarket; ürün eşleştirme, teklif ve satış geçmişini tek bir alışveriş deneyiminde buluşturur.
        </p>
      </header>

      <div className="feature-section__price-grid">
        <div className="feature-section__price-copy">
          <span className="feature-section__mini-label"><i aria-hidden="true" /> Fiyat geçmişi</span>
          <h3>Bir ürünün değerini, geçmiş satışlarıyla değerlendir.</h3>
          <p>
            İlan oluştururken doğru ürün modelini seç. O modelle eşleşen tamamlanmış satışlar,
            ürün detayındaki fiyat geçmişi grafiğinde görünür.
          </p>
          <Link className="feature-section__link" to="/marketplace">
            Ürünleri keşfet <span aria-hidden="true">→</span>
          </Link>
        </div>

        <article className="price-preview" aria-label="Fiyat geçmişi grafik arayüzü önizlemesi">
          <header className="price-preview__header">
            <div>
              <span className="price-preview__eyebrow">ÜRÜN DETAYI</span>
              <h3>Aynı modelin satış geçmişi</h3>
            </div>
            <span className="price-preview__badge"><i aria-hidden="true" /> GRAFİK ÖNİZLEMESİ</span>
          </header>
          <div className="price-preview__chart-heading">
            <div><span>Gerçek satış verileriyle oluşur</span><strong>Fiyat hareketi</strong></div>
            <span className="price-preview__chart-icon" aria-hidden="true">⌁</span>
          </div>
          <div className="price-preview__chart">
            <div className="price-preview__grid" aria-hidden="true">
              <span /><span /><span /><span />
            </div>
            <svg viewBox="0 0 640 230" role="img" aria-label="Fiyat geçmişi grafiğinin görsel önizlemesi; gerçek satış verisi göstermez">
              <defs>
                <linearGradient id="homePriceArea" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#58a6ff" stopOpacity=".25" />
                  <stop offset="100%" stopColor="#58a6ff" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path className="price-preview__area" d="M0 166 C42 157 55 145 92 151 S145 176 188 139 S246 125 282 136 S331 159 375 109 S432 106 470 94 S527 115 557 67 S606 55 640 30 L640 230 L0 230Z" />
              <path className="price-preview__line" d="M0 166 C42 157 55 145 92 151 S145 176 188 139 S246 125 282 136 S331 159 375 109 S432 106 470 94 S527 115 557 67 S606 55 640 30" />
              <circle className="price-preview__point" cx="375" cy="109" r="5" />
              <circle className="price-preview__point price-preview__point--latest" cx="640" cy="30" r="6" />
            </svg>
            <div className="price-preview__axis" aria-hidden="true"><span>Geçmiş</span><span>Son satış</span></div>
          </div>
          <p className="price-preview__note">
            Bu çizim yalnızca arayüzü gösterir. Gerçek grafik, seçilen modelin satış kayıtları varsa görüntülenir.
          </p>
        </article>
      </div>

      <div className="feature-section__solutions">
        {SOLUTIONS.map((solution, index) => (
          <article className="solution-card" key={solution.label}>
            <div className="solution-card__topline">
              <span className="solution-card__icon" aria-hidden="true">{solution.icon}</span>
              <span className="solution-card__number">0{index + 1}</span>
            </div>
            <span className="solution-card__label">{solution.label}</span>
            <h3>{solution.title}</h3>
            <p>{solution.description}</p>
          </article>
        ))}
      </div>
    </div>
  </section>
);
