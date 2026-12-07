import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import type { PurchaseRequest } from '../../services/api';
import { getCategoryLabel } from '../../data/categories';
import { parseListingContent } from '../../data/listingContent';
import { ProfileLink } from '../Profile/ProfileLink';
import './PurchaseRequestCard.css';

interface PurchaseRequestCardProps {
  request: PurchaseRequest;
}

const CONDITION_LABELS: Record<PurchaseRequest['condition_preference'], string> = {
  any: 'Yeni veya ikinci el',
  new: 'Yalnızca sıfır',
  used: 'İkinci el kabul edilir',
};

export const PurchaseRequestCard: React.FC<PurchaseRequestCardProps> = ({ request }) => {
  const { user } = useAuth();
  const parsedContent = parseListingContent(request.content);
  const details = parsedContent.details.filter((detail) => !detail.startsWith('Ürün durumu:'));

  return (
    <article className="purchase-request-card">
      <div className="purchase-request-card__topline">
        <span className="purchase-request-card__type">
          {request.requester_is_corporate ? 'Kurumsal satın alma talebi' : 'Bireysel alım talebi'}
        </span>
        <time dateTime={request.start_date}>
          {new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' }).format(new Date(request.start_date))}
        </time>
      </div>

      <div className="purchase-request-card__body">
        <div className="purchase-request-card__main">
          <div className="purchase-request-card__tags">
            <span className="tag tag--blue">{getCategoryLabel(request.category)}</span>
            <span className="purchase-request-card__condition">{CONDITION_LABELS[request.condition_preference]}</span>
          </div>
          <h3>{request.title}</h3>
          {parsedContent.description && <p className="purchase-request-card__description">{parsedContent.description}</p>}
          {details.length > 0 && (
            <ul className="purchase-request-card__specifications" aria-label="Aranan ürün özellikleri">
              {details.slice(0, 4).map((detail) => {
                const [label, ...valueParts] = detail.split(':');
                return (
                  <li key={detail}>
                    <span>{label}</span>
                    <strong>{valueParts.join(':').trim()}</strong>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <aside className="purchase-request-card__terms" aria-label="Talep koşulları">
          <div>
            <span>İstenen miktar</span>
            <strong>{request.quantity.toLocaleString('tr-TR')} adet</strong>
          </div>
          <div>
            <span>Azami birim bütçe</span>
            <strong>{request.max_budget ? `${request.max_budget.toLocaleString('tr-TR')} ₺` : 'Belirtilmedi'}</strong>
          </div>
          {request.delivery_location && (
            <div>
              <span>Teslimat</span>
              <strong>{request.delivery_location}</strong>
            </div>
          )}
          {request.required_by && (
            <div>
              <span>İhtiyaç tarihi</span>
              <strong>{new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${request.required_by}T00:00:00`))}</strong>
            </div>
          )}
          {request.invoice_required && <span className="purchase-request-card__invoice">Faturalı alım gerekli</span>}
        </aside>
      </div>

      <footer className="purchase-request-card__footer">
        <span className="purchase-request-card__owner">
          Talep sahibi: <ProfileLink userId={request.user_id} />
        </span>
        {user?.id !== request.user_id && (
          <Link
            className="purchase-request-card__contact"
            to={`/messages?recipient=${request.user_id}&request=${request.id}`}
          >
            Teklif için iletişime geç
          </Link>
        )}
      </footer>
    </article>
  );
};
