import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { Button } from '../../components/ui/Button';
import { GlassInput } from '../../components/ui/GlassInput';
import { registerUser, requestPasswordReset } from '../../services/api';
import './Auth.css';

export const Auth: React.FC = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [isPasswordReset, setIsPasswordReset] = useState(false);
  
  // Form State'leri
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isCorporate, setIsCorporate] = useState(false);
  const [privacyNoticeAcknowledged, setPrivacyNoticeAcknowledged] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);

  // UI State'leri
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { login, user, status } = useAuth();
  const redirectTo = typeof (location.state as { from?: unknown } | null)?.from === 'string'
    && (location.state as { from: string }).from.startsWith('/')
    && !(location.state as { from: string }).from.startsWith('//')
    ? (location.state as { from: string }).from
    : '/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      if (isLogin) {
        // Oturum HttpOnly çerezlerle kurulur; tarayıcı depolamasına hiçbir kimlik bilgisi yazılmaz.
        await login({ email, password });
        setPassword('');
        navigate(redirectTo, { replace: true });
      } else {
        await registerUser({
          name,
          email,
          password,
          is_corporate: isCorporate,
          privacy_notice_acknowledged: privacyNoticeAcknowledged,
          marketing_consent: marketingConsent,
        });
        setSuccess(`Kayıt başarılı. ${isCorporate ? 'Kurumsal mağazan' : 'Hesabın'} oluşturuldu. Şimdi giriş yapabilirsin.`);
        setIsLogin(true);
        setPassword('');
        setPrivacyNoticeAcknowledged(false);
        setMarketingConsent(false);
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Bir hata oluştu. Lütfen tekrar deneyin.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      await requestPasswordReset(email);
      setSuccess('Şifre sıfırlama isteğin alındı.');
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : 'Şifre sıfırlama isteği gönderilemedi.');
    } finally {
      setLoading(false);
    }
  };

  const clearFeedback = () => {
    setError(null);
    setSuccess(null);
  };

  // Zaten giriş yapmış kullanıcı giriş sayfasını görmez.
  if (status === 'authenticated' && user && !loading) {
    return <Navigate to={redirectTo} replace />;
  }

  return (
    <main className="auth-wrapper">
      
      <div className="auth-header">
        <div className="auth-header__logo">ReMarket</div>
        <h1 className="auth-header__title">
          {isPasswordReset ? 'Şifreni sıfırla' : isLogin ? "ReMarket'a giriş yap" : "ReMarket'a katıl"}
        </h1>
      </div>

      <div className="auth-box">
        {error && (
          <div className="auth-message auth-message--error" role="alert">
            {error}
          </div>
        )}
        {success && <div className="auth-message auth-message--success" role="status">{success}</div>}

        {isPasswordReset ? (
          <form className="auth-form" onSubmit={handlePasswordReset}>
            <p className="auth-form__description">Hesabına bağlı e-posta adresini gir; sıfırlama isteğini oluşturalım.</p>
            <div className="auth-form__group">
              <label htmlFor="auth-reset-email">E-posta adresi</label>
              <GlassInput
                id="auth-reset-email"
                type="email"
                value={email}
                onChange={(event) => { setEmail(event.target.value); clearFeedback(); }}
                autoComplete="email"
                required
              />
            </div>
            <Button variant="primary" className="w-full mt-2" type="submit" disabled={loading}>
              {loading ? 'Gönderiliyor...' : 'Sıfırlama isteği gönder'}
            </Button>
            <button
              className="auth-form__back"
              type="button"
              onClick={() => { setIsPasswordReset(false); clearFeedback(); }}
            >
              Giriş ekranına dön
            </button>
          </form>
        ) : (
        <form className="auth-form" onSubmit={handleSubmit}>
          
          {!isLogin && (
            <>
              <fieldset className="auth-form__account-type">
                <legend>Hesap türü</legend>
                <div className="auth-form__account-options">
                  <label className={`auth-form__account-option${!isCorporate ? ' auth-form__account-option--selected' : ''}`}>
                    <input
                      type="radio"
                      name="account-type"
                      value="individual"
                      checked={!isCorporate}
                      onChange={() => { setIsCorporate(false); clearFeedback(); }}
                    />
                    <span>
                      <strong>Bireysel</strong>
                      <small>Kişisel alım satım</small>
                    </span>
                  </label>
                  <label className={`auth-form__account-option${isCorporate ? ' auth-form__account-option--selected' : ''}`}>
                    <input
                      type="radio"
                      name="account-type"
                      value="corporate"
                      checked={isCorporate}
                      onChange={() => { setIsCorporate(true); clearFeedback(); }}
                    />
                    <span>
                      <strong>Kurumsal</strong>
                      <small>Mağaza hesabı</small>
                    </span>
                  </label>
                </div>
              </fieldset>
              <div className="auth-form__group">
                <label htmlFor="auth-name">{isCorporate ? 'Mağaza adı' : 'Kullanıcı adı'}</label>
                <GlassInput
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => { setName(e.target.value); clearFeedback(); }}
                  autoComplete="username"
                  maxLength={40}
                  required
                />
              </div>
              
            </>
          )}
          
          <div className="auth-form__group">
            <label htmlFor="auth-email">E-posta adresi</label>
            <GlassInput 
              id="auth-email"
              type="email" 
              value={email}
              onChange={(e) => { setEmail(e.target.value); clearFeedback(); }}
              autoComplete="email"
              required 
            />
          </div>
          
          <div className="auth-form__group">
            <label htmlFor="auth-password">
              <span>Şifre</span>
              {isLogin && (
                <button
                  type="button"
                  className="auth-form__link"
                  onClick={() => { setIsPasswordReset(true); clearFeedback(); }}
                >
                  Şifreni mi unuttun?
                </button>
              )}
            </label>
            <GlassInput 
              id="auth-password"
              type="password" 
              value={password}
              onChange={(e) => { setPassword(e.target.value); clearFeedback(); }}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              minLength={isLogin ? undefined : 8}
              required 
            />
          </div>

          {!isLogin ? (
            <>
              <details className="auth-form__privacy-details">
                <summary>Kayıt sırasında hangi bilgiler kullanılır?</summary>
                <p>
                  Hesap oluşturmak ve hesabı yönetmek için kullanıcı adı, e-posta adresi ve hesap türü
                  kullanılır. Bu kısa bilgilendirme, yayımdan önce işletmenin gerçek veri sorumlusu
                  ve iletişim bilgileriyle tamamlanması gereken taslaktır; tek başına yasal aydınlatma
                  metni yerine geçmez.
                </p>
              </details>
              <label className="auth-form__consent">
                <input
                  type="checkbox"
                  checked={privacyNoticeAcknowledged}
                  onChange={(event) => {
                    setPrivacyNoticeAcknowledged(event.target.checked);
                    clearFeedback();
                  }}
                  required
                />
                <span>
                  <strong>Aydınlatma bilgilendirmesini okudum.</strong>
                  <small>Bu onay, bilgilendirildiğini kaydeder; açık rıza yerine geçmez.</small>
                </span>
              </label>
              <label className="auth-form__consent">
                <input
                  type="checkbox"
                  checked={marketingConsent}
                  onChange={(event) => {
                    setMarketingConsent(event.target.checked);
                    clearFeedback();
                  }}
                />
                <span>
                  <strong>Kampanya ve duyuruları e-posta ile almak istiyorum.</strong>
                  <small>İsteğe bağlıdır; seçmezsen hesabını yine oluşturabilirsin.</small>
                </span>
              </label>
            </>
          ) : (
            <>
            </>
          )}
          
          <Button 
            variant="primary" 
            className="w-full mt-2" 
            type="submit"
            disabled={loading}
          >
            {loading ? "İşleniyor..." : isLogin ? "Giriş yap" : "Hesap oluştur"}
          </Button>

        </form>
        )}
      </div>


      {!isPasswordReset && <div className="auth-callout">
        {isLogin ? (
          <p>
            Hesabın yok mu?{' '}
            <button 
              type="button" 
              className="auth-callout__btn" 
              onClick={() => {
                clearFeedback();
                setIsLogin(false);
              }}
            >
              Kayıt ol
            </button>
          </p>
        ) : (
          <p>
            Zaten bir hesabın var mı?{' '}
            <button 
              type="button" 
              className="auth-callout__btn" 
              onClick={() => {
                clearFeedback();
                setIsLogin(true);
              }}
            >
              Giriş yap
            </button>
          </p>
        )}
      </div>}

    </main>
  );
};