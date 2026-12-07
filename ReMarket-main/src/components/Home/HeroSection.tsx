import React from 'react';
import { Link } from 'react-router-dom';
import './HeroSection.css';

export const HeroSection: React.FC = () => (
  <section className="hero-fluid">
    <div className="hero-fluid__glow hero-fluid__glow--primary" aria-hidden="true" />
    <div className="hero-fluid__glow hero-fluid__glow--secondary" aria-hidden="true" />
    <div className="hero-fluid__grid">
      <div className="hero-fluid__content">
        <span className="hero-fluid__eyebrow"><span aria-hidden="true" /> Elektronik için yeni nesil pazaryeri</span>
        <h1 className="hero-fluid__title">
          Teknolojinin <span>yeni sahibini</span> bul.
        </h1>
        <p className="hero-fluid__subtitle">
          İlanları keşfet, ürünün geçmiş satışlarını incele. Teklifini ver veya satıcınla doğrudan konuş.
        </p>
        <div className="hero-fluid__actions">
          <Link className="hero-fluid__btn-primary" to="/marketplace">İlanları keşfet <span aria-hidden="true">→</span></Link>
          <a className="hero-fluid__btn-secondary" href="#remarket-cozumleri">Nasıl çalışır?</a>
        </div>
        <div className="hero-fluid__proof" aria-label="Pazaryeri özellikleri">
          <span><i aria-hidden="true">✓</i> Ürün modelini eşleştir</span>
          <span><i aria-hidden="true">✓</i> Teklifleri karşılaştır</span>
          <span><i aria-hidden="true">✓</i> Güvenle iletişim kur</span>
        </div>
      </div>

      <div className="hero-fluid__visual">
        <div className="hero-fluid__orbit hero-fluid__orbit--outer" aria-hidden="true" />
        <div className="hero-fluid__orbit hero-fluid__orbit--inner" aria-hidden="true" />
        <article className="auction-preview" aria-label="Mezat arayüzü önizlemesi">
          <header className="auction-preview__header">
            <div className="auction-preview__heading">
              <span className="auction-preview__icon" aria-hidden="true">↗</span>
              <span><strong>Teklif akışı</strong><small>Mezat arayüzü önizlemesi</small></span>
            </div>
            <span className="auction-preview__badge"><i aria-hidden="true" /> ÖRNEK</span>
          </header>

          <div className="auction-preview__product">
            <div className="auction-preview__product-icon" aria-hidden="true"><span>RM</span></div>
            <div className="auction-preview__product-info">
              <span>İlan önizlemesi</span>
              <strong>Ürününe gelen teklifleri gör</strong>
            </div>
            <span className="auction-preview__arrow" aria-hidden="true">↗</span>
          </div>

          <div className="auction-preview__price">
            <span>Teklifler tek ekranda</span>
            <strong>Karşılaştır <i aria-hidden="true">✦</i></strong>
            <div className="auction-preview__sparkline" aria-hidden="true">
              <svg viewBox="0 0 360 70" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="auctionPreviewGlow" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#58a6ff" stopOpacity=".3" />
                    <stop offset="100%" stopColor="#58a6ff" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path className="auction-preview__sparkline-area" d="M0 58 C35 53 36 42 70 46 S116 52 142 34 S186 44 214 27 S257 34 286 18 S329 28 360 6 L360 70 L0 70Z" />
                <path className="auction-preview__sparkline-line" d="M0 58 C35 53 36 42 70 46 S116 52 142 34 S186 44 214 27 S257 34 286 18 S329 28 360 6" />
              </svg>
            </div>
          </div>

          <div className="auction-preview__offers">
            <div className="auction-preview__offers-heading"><span>Teklifleri değerlendir</span><span>Örnek akış</span></div>
            <div className="auction-preview__offer">
              <span className="auction-preview__avatar auction-preview__avatar--blue">A</span>
              <span className="auction-preview__offer-name"><strong>Alıcı teklifi</strong><small>Teklifini iletir</small></span>
              <span className="auction-preview__offer-status">Yeni teklif</span>
            </div>
            <div className="auction-preview__offer auction-preview__offer--highlight">
              <span className="auction-preview__avatar auction-preview__avatar--purple">S</span>
              <span className="auction-preview__offer-name"><strong>Sen değerlendir</strong><small>Karar sende</small></span>
              <span className="auction-preview__offer-check" aria-hidden="true">✓</span>
            </div>
          </div>
          <p className="auction-preview__disclaimer">Önizlemedir; gerçek teklifler ilan detayında görüntülenir.</p>
        </article>
      </div>
    </div>
    <a className="hero-fluid__scroll" href="#remarket-cozumleri"><span /> Keşfet</a>
  </section>
);
