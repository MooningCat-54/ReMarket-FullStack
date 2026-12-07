import React from 'react';
import type { PriceHistoryResponse } from '../../services/api';
import './PriceHistoryChart.css';

interface Props {
  history: PriceHistoryResponse | null;
  loading: boolean;
  error: string | null;
}

export const PriceHistoryChart: React.FC<Props> = ({ history, loading, error }) => {
  if (loading) {
    return <section className="price-history"><p className="price-history__state">Fiyat geçmişi yükleniyor...</p></section>;
  }

  if (error) {
    return <section className="price-history"><p className="price-history__state price-history__state--error" role="alert">{error}</p></section>;
  }

  if (!history?.model) {
    return (
      <section className="price-history">
        <header className="price-history__header"><div><span>Fiyat geçmişi</span><h2>Orijinal model seçilmemiş</h2></div></header>
        <p className="price-history__state">Bu ilan bir katalog modeline bağlanmamış; geçmiş satış verisi oluşturulamaz.</p>
      </section>
    );
  }

  if (history.points.length === 0) {
    return (
      <section className="price-history">
        <header className="price-history__header"><div><span>Orijinal model</span><h2>{history.model.brand} {history.model.name}</h2></div></header>
        <p className="price-history__state">Bu model için henüz kabul edilmiş satış geçmişi bulunmuyor.</p>
      </section>
    );
  }

  const prices = history.points.map((point) => point.sale_price);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const range = maxPrice - minPrice || 1;
  const chartWidth = 560;
  const chartHeight = 220;
  const points = history.points.map((point, index) => {
    const x = history.points.length === 1 ? chartWidth / 2 : (index / (history.points.length - 1)) * chartWidth;
    const y = chartHeight - ((point.sale_price - minPrice) / range) * (chartHeight - 30) - 15;
    return { x, y, point };
  });
  const linePath = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
  const areaPath = `${linePath} L ${points.at(-1)?.x ?? chartWidth} ${chartHeight} L ${points[0]?.x ?? 0} ${chartHeight} Z`;
  const firstPrice = prices[0];
  const lastPrice = prices.at(-1) ?? firstPrice;
  const change = firstPrice ? ((lastPrice - firstPrice) / firstPrice) * 100 : 0;

  return (
    <section className="price-history">
      <header className="price-history__header">
        <div><span>Orijinal model fiyat geçmişi</span><h2>{history.model.brand} {history.model.name}</h2></div>
        <div className={`price-history__change${change < 0 ? ' price-history__change--down' : ''}`}>
          <strong>{change >= 0 ? '+' : ''}{change.toFixed(1)}%</strong>
          <span>Dönem değişimi</span>
        </div>
      </header>
      <div className="price-history__chart">
        <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} role="img" aria-label={`${history.model.brand} ${history.model.name} geçmiş satış fiyat grafiği`}>
          <line x1="0" y1="205" x2="560" y2="205" />
          <line x1="0" y1="110" x2="560" y2="110" />
          <line x1="0" y1="15" x2="560" y2="15" />
          <path className="price-history__area" d={areaPath} />
          <path className="price-history__line" d={linePath} />
          {points.map(({ x, y, point }) => (
            <circle className="price-history__point" key={point.id} cx={x} cy={y} r="5">
              <title>{point.sale_price.toLocaleString('tr-TR')} ₺</title>
            </circle>
          ))}
        </svg>
      </div>
      <footer className="price-history__footer">
        <div><span>İlk satış</span><strong>{firstPrice.toLocaleString('tr-TR')} ₺</strong></div>
        <div><span>Son satış</span><strong>{lastPrice.toLocaleString('tr-TR')} ₺</strong></div>
        <div><span>Kayıt sayısı</span><strong>{history.points.length}</strong></div>
      </footer>
    </section>
  );
};
