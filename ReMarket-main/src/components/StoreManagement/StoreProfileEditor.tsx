import React from 'react';
import { Link } from 'react-router-dom';
import './StoreProfileEditor.css';

export interface StoreForm {
  full_name: string;
  bio: string;
  banner_url: string;
  store_address: string;
}

interface Props {
  form: StoreForm;
  error: string | null;
  success: string | null;
  saving: boolean;
  uploadingBanner: boolean;
  onBannerChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onChange: (field: keyof StoreForm, value: string) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

export const StoreProfileEditor: React.FC<Props> = ({
  form, error, success, saving, uploadingBanner, onBannerChange, onChange, onSubmit,
}) => (
  <section className="store-management__profile">
    <div className="store-management__section-heading">
      <div><span className="store-management__section-eyebrow">Vitrin düzeni</span><h2>Mağaza bilgileri</h2></div>
      <Link to="/profile">Mağazayı görüntüle <span aria-hidden="true">→</span></Link>
    </div>
    <div className="store-management__profile-grid">
      <form className="store-management__form" onSubmit={onSubmit}>
        {error && <p className="store-management__message store-management__message--error" role="alert">{error}</p>}
        {success && <p className="store-management__message store-management__message--success" role="status">{success}</p>}
        <label className="store-management__field"><span>Mağaza adı</span><input type="text" value={form.full_name} onChange={(event) => onChange('full_name', event.target.value)} maxLength={80} required /></label>
        <label className="store-management__field"><span>Kapak görseli <small>(isteğe bağlı)</small></span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={onBannerChange} disabled={uploadingBanner} /></label>
        <label className="store-management__field"><span>Mağaza açıklaması</span><textarea value={form.bio} onChange={(event) => onChange('bio', event.target.value)} rows={4} maxLength={500} placeholder="Mağazanı ve satış yaklaşımını kısaca tanıt." /><small className="store-management__counter">{form.bio.length}/500</small></label>
        <label className="store-management__field"><span>Mağaza adresi <small>(herkese açık, isteğe bağlı)</small></span><textarea value={form.store_address} onChange={(event) => onChange('store_address', event.target.value)} rows={2} maxLength={300} placeholder="Örn. Şişli, İstanbul" /><small className="store-management__counter">{form.store_address.length}/300</small></label>
        <button className="store-management__save" type="submit" disabled={saving}>{saving ? 'Kaydediliyor...' : 'Mağaza bilgilerini kaydet'}</button>
      </form>
      <aside className="store-profile-preview" aria-label="Mağaza kapak önizlemesi">
        <div className={`store-profile-preview__banner${form.banner_url ? ' store-profile-preview__banner--image' : ''}`}>
          {form.banner_url
            ? <img src={form.banner_url} alt="" />
            : <span>Kapak görseli önizlemesi</span>}
        </div>
        <div className="store-profile-preview__body">
          <span className="store-profile-preview__avatar">{form.full_name.slice(0, 2).toUpperCase() || 'RM'}</span>
          <div><strong>{form.full_name || 'Mağaza adı'}</strong><p>{form.bio || 'Mağaza açıklaması burada görüntülenecek.'}</p></div>
        </div>
        <span className="store-profile-preview__label">Önizleme · kaydedilmemiş değişiklikler dahil</span>
      </aside>
    </div>
  </section>
);
