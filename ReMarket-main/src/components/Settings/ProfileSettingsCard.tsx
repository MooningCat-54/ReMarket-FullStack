import React from 'react';
import type { UserProfile } from '../../services/api';
import './ProfileSettingsCard.css';

export interface ProfileForm {
  username: string;
  full_name: string;
  phone: string;
  bio: string;
  avatar_url: string;
}

interface Props {
  profile: UserProfile;
  form: ProfileForm;
  error: string | null;
  success: string | null;
  saving: boolean;
  uploadingAvatar: boolean;
  onAvatarChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onFieldChange: (field: keyof ProfileForm, value: string) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

export const ProfileSettingsCard: React.FC<Props> = ({
  profile, form, error, success, saving, uploadingAvatar, onAvatarChange, onFieldChange, onSubmit,
}) => (
  <section className="settings-card" id="profile-settings">
    <header className="settings-card__header"><div><span className="settings-card__eyebrow">Herkese açık profil</span><h2>Profil bilgileri</h2><p>Bu bilgiler profil sayfanda ve ilanlarında görüntülenebilir.</p></div></header>
    {error && <p className="settings-card__message settings-card__message--error" role="alert">{error}</p>}
    {success && <p className="settings-card__message settings-card__message--success" role="status">{success}</p>}
    <form className="settings-form" onSubmit={onSubmit}>
      <div className="settings-form__row">
        <label className="settings-form__field"><span>Kullanıcı adı</span><input type="text" value={form.username} onChange={(event) => onFieldChange('username', event.target.value)} autoComplete="username" maxLength={40} required /></label>
        <label className="settings-form__field"><span>Görünen ad</span><input type="text" value={form.full_name} onChange={(event) => onFieldChange('full_name', event.target.value)} autoComplete="name" maxLength={80} required /></label>
      </div>
      <label className="settings-form__field"><span>E-posta adresi</span><input type="email" value={profile.email || ''} autoComplete="email" disabled /><small>E-posta değişikliği şu an ayarlardan yapılamıyor.</small></label>
      <div className="settings-form__row">
        <label className="settings-form__field"><span>Telefon <small>(isteğe bağlı)</small></span><input type="tel" value={form.phone} onChange={(event) => onFieldChange('phone', event.target.value)} autoComplete="tel" maxLength={30} /></label>
        <label className="settings-form__field">
          <span>Profil görseli <small>(isteğe bağlı)</small></span>
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onAvatarChange} disabled={uploadingAvatar} />
          {form.avatar_url && <img className="settings-form__avatar-preview" src={form.avatar_url} alt="Profil görseli önizlemesi" />}
        </label>
      </div>
      <label className="settings-form__field"><span>Kısa tanıtım <small>(isteğe bağlı)</small></span><textarea value={form.bio} onChange={(event) => onFieldChange('bio', event.target.value)} rows={4} maxLength={300} placeholder="Kendinden veya mağazandan kısaca bahset." /><small className="settings-form__counter">{form.bio.length}/300</small></label>
      <footer className="settings-form__footer"><span>Değişiklikler profilinde görünür.</span><button className="settings-form__submit" type="submit" disabled={saving}>{saving ? 'Kaydediliyor...' : 'Profil bilgilerini kaydet'}</button></footer>
    </form>
  </section>
);
