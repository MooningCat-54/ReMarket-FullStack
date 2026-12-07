import React from 'react';

interface Props {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  error: string | null;
  success: string | null;
  saving: boolean;
  onCurrentPasswordChange: (value: string) => void;
  onNewPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

export const PasswordSettingsCard: React.FC<Props> = ({
  currentPassword, newPassword, confirmPassword, error, success, saving,
  onCurrentPasswordChange, onNewPasswordChange, onConfirmPasswordChange, onSubmit,
}) => (
  <section className="settings-card" id="password-settings">
    <header className="settings-card__header"><div><span className="settings-card__eyebrow">Oturum güvenliği</span><h2>Şifre ve giriş</h2><p>Hesabını korumak için mevcut şifrenle birlikte yeni şifreni oluştur.</p></div></header>
    {error && <p className="settings-card__message settings-card__message--error" role="alert">{error}</p>}
    {success && <p className="settings-card__message settings-card__message--success" role="status">{success}</p>}
    <form className="settings-form" onSubmit={onSubmit}>
      <label className="settings-form__field"><span>Mevcut şifre</span><input type="password" value={currentPassword} onChange={(event) => onCurrentPasswordChange(event.target.value)} autoComplete="current-password" required /></label>
      <div className="settings-form__row">
        <label className="settings-form__field"><span>Yeni şifre</span><input type="password" value={newPassword} onChange={(event) => onNewPasswordChange(event.target.value)} autoComplete="new-password" minLength={8} required /></label>
        <label className="settings-form__field"><span>Yeni şifre tekrar</span><input type="password" value={confirmPassword} onChange={(event) => onConfirmPasswordChange(event.target.value)} autoComplete="new-password" minLength={8} required /></label>
      </div>
      <footer className="settings-form__footer"><span>En az 8 karakter kullan.</span><button className="settings-form__submit" type="submit" disabled={saving}>{saving ? 'Güncelleniyor...' : 'Şifreyi güncelle'}</button></footer>
    </form>
  </section>
);
