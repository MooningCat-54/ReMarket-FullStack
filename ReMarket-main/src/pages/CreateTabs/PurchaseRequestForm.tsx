import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { Button } from '../../components/ui/Button';
import { GlassInput } from '../../components/ui/GlassInput';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/TextArea';
import { CategoryPicker } from '../../components/Categories/CategoryPicker';
import { CategorySpecifications } from '../../components/Categories/CategorySpecifications';
import { getCategorySpecifications } from '../../data/categories';
import { combineListingContent } from '../../data/listingContent';
import { createPurchaseRequest } from '../../services/api';

type ConditionPreference = 'any' | 'new' | 'used';

const CONDITION_OPTIONS: { value: ConditionPreference; label: string }[] = [
  { value: 'any', label: 'Yeni veya ikinci el olabilir' },
  { value: 'new', label: 'Yalnızca sıfır' },
  { value: 'used', label: 'İkinci el de olabilir' },
];

export const PurchaseRequestForm: React.FC = () => {
  const navigate = useNavigate();
  const { user: profile, status: authStatus } = useAuth();
  const profileLoading = authStatus === 'loading';
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [maxBudget, setMaxBudget] = useState('');
  const [conditionPreference, setConditionPreference] = useState<ConditionPreference>('any');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [requiredBy, setRequiredBy] = useState('');
  const [invoiceRequired, setInvoiceRequired] = useState(true);
  const [specifications, setSpecifications] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!profile || !category) {
      setError('Talep oluşturmak için kategori seçin ve hesabınıza giriş yapın.');
      return;
    }

    setLoading(true);
    try {
      const specificationDetails = getCategorySpecifications(category)
        .filter((field) => specifications[field.name]?.trim())
        .map((field) => `${field.label}: ${specifications[field.name].trim()}`);
      await createPurchaseRequest({
        title: title.trim(),
        category,
        content: combineListingContent(description, specificationDetails),
        quantity: profile.is_corporate ? Number(quantity) : 1,
        max_budget: maxBudget ? Number(maxBudget) : null,
        condition_preference: conditionPreference,
        delivery_location: deliveryLocation.trim() || null,
        ...(profile.is_corporate ? {
          required_by: requiredBy || null,
          invoice_required: invoiceRequired,
        } : {}),
      });
      navigate('/marketplace?type=requests');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Talep yayınlanamadı.');
    } finally {
      setLoading(false);
    }
  };

  if (profileLoading) {
    return <p className="create-post__loading" role="status">Hesap bilgileri yükleniyor...</p>;
  }

  if (!profile) {
    return (
      <div className="create-post__loading">
        <p>{error || 'Alım talebi oluşturmak için giriş yapmalısın.'}</p>
        <Link className="create-post__cancel" to="/auth">Giriş yap</Link>
      </div>
    );
  }

  return (
    <form className="create-post__form purchase-request-form" onSubmit={(event) => void handleSubmit(event)}>
      <section className="create-post__section">
        <header className="create-post__section-heading">
          <span className="create-post__section-number">01</span>
          <div>
            <h2>{profile.is_corporate ? 'Satın alma talebi' : 'Aradığın ürünü tanımla'}</h2>
            <p>
              {profile.is_corporate
                ? 'Satıcıların karşılaştırılabilir teklif sunabilmesi için satın alma koşullarını belirt.'
                : 'Ürün bilgilerini ve bütçeni paylaş; sana uygun satıcılar ulaşabilsin.'}
            </p>
          </div>
        </header>

        {profile.is_corporate && (
          <div className="purchase-request-form__notice">
            Kurumsal satın alma talebi · Talebin mağaza hesabın adına yayınlanacak.
          </div>
        )}

        <div className="create-post__field">
          <label className="create-post__label" htmlFor="purchase-request-title">
            {profile.is_corporate ? 'Ürün / satın alma talebi' : 'Aradığın ürün'}
          </label>
          <GlassInput
            id="purchase-request-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={profile.is_corporate ? 'Örn: Ofis için 10 adet 24 inç monitör' : 'Örn: Lenovo ThinkPad T14 Gen 3'}
            required
            minLength={3}
            maxLength={160}
          />
        </div>

        <div className="create-post__field">
          <span className="create-post__label">Kategori</span>
          <CategoryPicker
            value={category}
            onChange={(nextCategory) => {
              setCategory(nextCategory);
              setSpecifications({});
            }}
          />
        </div>

        {category && (
          <div className="create-post__field">
            <CategorySpecifications
              category={category}
              values={specifications}
              onChange={(name, value) => setSpecifications((current) => ({ ...current, [name]: value }))}
            />
          </div>
        )}

        <div className="create-post__field">
          <label className="create-post__label" htmlFor="purchase-request-condition">Kabul edilen ürün durumu</label>
          <Select
            id="purchase-request-condition"
            options={CONDITION_OPTIONS}
            value={conditionPreference}
            onChange={(event) => setConditionPreference(
              CONDITION_OPTIONS.find((option) => option.value === event.target.value)?.value || 'any'
            )}
          />
        </div>
      </section>

      <section className="create-post__section">
        <header className="create-post__section-heading">
          <span className="create-post__section-number">02</span>
          <div>
            <h2>{profile.is_corporate ? 'Miktar ve satın alma koşulları' : 'Bütçe ve teslimat'}</h2>
            <p>Bu bilgiler satıcıların talebinin sana uygun olup olmadığını anlamasına yardımcı olur.</p>
          </div>
        </header>

        {profile.is_corporate && (
          <div className="create-post__field">
            <label className="create-post__label" htmlFor="purchase-request-quantity">İstenen adet</label>
            <GlassInput
              id="purchase-request-quantity"
              type="number"
              min="1"
              step="1"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              required
            />
          </div>
        )}

        <div className="create-post__field-row">
          <div className="create-post__field">
            <label className="create-post__label" htmlFor="purchase-request-budget">
              {profile.is_corporate ? 'Birim başına azami bütçe (₺)' : 'Azami bütçe (₺)'}
            </label>
            <GlassInput
              id="purchase-request-budget"
              type="number"
              min="0.01"
              step="0.01"
              value={maxBudget}
              onChange={(event) => setMaxBudget(event.target.value)}
              placeholder="Belirtmek istemiyorum"
            />
          </div>
          <div className="create-post__field">
            <label className="create-post__label" htmlFor="purchase-request-location">Teslimat konumu</label>
            <GlassInput
              id="purchase-request-location"
              value={deliveryLocation}
              onChange={(event) => setDeliveryLocation(event.target.value)}
              placeholder="Örn: İstanbul, Kadıköy"
            />
          </div>
        </div>

        {profile.is_corporate && (
          <>
            <div className="create-post__field">
              <label className="create-post__label" htmlFor="purchase-request-deadline">Ürüne ihtiyaç duyulan tarih</label>
              <GlassInput
                id="purchase-request-deadline"
                type="date"
                min={new Date().toISOString().slice(0, 10)}
                value={requiredBy}
                onChange={(event) => setRequiredBy(event.target.value)}
              />
            </div>
            <label className="purchase-request-form__checkbox">
              <input
                type="checkbox"
                checked={invoiceRequired}
                onChange={(event) => setInvoiceRequired(event.target.checked)}
              />
              <span>Faturalı alım gerekli</span>
            </label>
          </>
        )}

        <div className="create-post__field">
          <label className="create-post__label" htmlFor="purchase-request-description">
            {profile.is_corporate ? 'Teknik şartlar ve ek notlar' : 'Ek açıklama'}
          </label>
          <Textarea
            id="purchase-request-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={profile.is_corporate
              ? 'Teslimat, garanti, uyumluluk veya teklif şartlarını belirt.'
              : 'Aradığın ürünün özelliklerini ve tercihlerini belirt.'}
            required
          />
        </div>
      </section>

      {error && <div className="create-post__error" role="alert">{error}</div>}

      <footer className="create-post__footer">
        <div className="create-post__footer-info">
          <p className="create-post__footer-note">Talep yayınlandıktan sonra satıcılar teklif için seninle iletişime geçebilir.</p>
          <Link className="create-post__cancel" to="/marketplace?type=requests">Vazgeç</Link>
        </div>
        <Button variant="primary" size="lg" className="create-post__submit" type="submit" disabled={loading}>
          {loading ? 'Yayınlanıyor...' : 'Alım talebini yayınla'}
        </Button>
      </footer>
    </form>
  );
};
