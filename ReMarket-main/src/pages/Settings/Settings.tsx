import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { PasswordSettingsCard } from '../../components/Settings/PasswordSettingsCard';
import { ProfileSettingsCard, type ProfileForm } from '../../components/Settings/ProfileSettingsCard';
import { getUserProfile, updateUserPassword, updateUserProfile, uploadImage, type UserProfile } from '../../services/api';
import './Settings.css';

const EMPTY_PROFILE: ProfileForm = { username: '', full_name: '', phone: '', bio: '', avatar_url: '' };

export const Settings: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [form, setForm] = useState<ProfileForm>(EMPTY_PROFILE);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const { user, replaceUser } = useAuth();
  const userId = user?.id ?? 0;

  useEffect(() => {
    const loadProfile = async () => {
      if (!Number.isInteger(userId) || userId <= 0) {
        setProfileError('Ayarlarını görüntülemek için önce giriş yapmalısın.');
        setLoading(false);
        return;
      }
      try {
        const userProfile = await getUserProfile(userId);
        setProfile(userProfile);
        setForm({
          username: userProfile.username || '',
          full_name: userProfile.full_name || '',
          phone: userProfile.phone || '',
          bio: userProfile.bio || '',
          avatar_url: userProfile.avatar_url || '',
        });
      } catch (loadError) {
        setProfileError(loadError instanceof Error ? loadError.message : 'Profil bilgileri yüklenemedi.');
      } finally {
        setLoading(false);
      }
    };
    void loadProfile();
  }, [userId]);

  const updateFormField = (field: keyof ProfileForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setProfileError(null);
    setProfileSuccess(null);
  };

  const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setProfileError(null);
    setUploadingAvatar(true);
    try {
      const uploaded = await uploadImage(file, 'avatar');
      setForm((current) => ({ ...current, avatar_url: uploaded.url }));
    } catch (uploadError) {
      setProfileError(uploadError instanceof Error ? uploadError.message : 'Profil görseli yüklenemedi.');
      event.target.value = '';
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleProfileSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);
    if (!profile || !form.username.trim() || !form.full_name.trim()) {
      setProfileError('Kullanıcı adı ve görünen ad zorunludur.');
      return;
    }
    try {
      setSavingProfile(true);
      const updatedProfile = await updateUserProfile(userId, {
        username: form.username.trim(),
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        bio: form.bio.trim() || null,
        avatar_url: form.avatar_url.trim() || null,
      });
      setProfile(updatedProfile);
      setForm({
        username: updatedProfile.username || '',
        full_name: updatedProfile.full_name || '',
        phone: updatedProfile.phone || '',
        bio: updatedProfile.bio || '',
        avatar_url: updatedProfile.avatar_url || '',
      });
      if (user) replaceUser({ ...user, ...updatedProfile, role: user.role, email: updatedProfile.email ?? user.email });
      setProfileSuccess('Profil bilgilerin kaydedildi.');
    } catch (saveError) {
      setProfileError(saveError instanceof Error ? saveError.message : 'Profil bilgileri kaydedilemedi.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);
    if (newPassword.length < 8 || !/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(newPassword) || !/\d/.test(newPassword)) {
      setPasswordError('Yeni şifren en az 8 karakter olmalı ve en az bir harf ile bir rakam içermeli.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Yeni şifreler eşleşmiyor.');
      return;
    }
    try {
      setSavingPassword(true);
      // Şifre değişince sunucu diğer tüm cihazların oturumunu kapatır; bu cihaz için yeni oturum döner.
      const session = await updateUserPassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      replaceUser(session.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Şifren güncellendi.');
    } catch (saveError) {
      setPasswordError(saveError instanceof Error ? saveError.message : 'Şifre güncellenemedi.');
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return <main className="settings-page"><p className="settings-page__state" role="status">Ayarlar yükleniyor...</p></main>;
  }

  if (profileError && !profile) {
    return (
      <main className="settings-page">
        <section className="settings-page__state settings-page__state--error" role="alert">
          <h1>Ayarlar açılamadı</h1><p>{profileError}</p><Link to="/auth">Giriş sayfasına git</Link>
        </section>
      </main>
    );
  }

  if (!profile) return null;

  return (
    <main className="settings-page">
      <header className="settings-page__header">
        <div><span className="settings-page__eyebrow">Hesabını yönet</span><h1>Hesap ayarları</h1><p>Profil bilgilerini ve giriş bilgilerini buradan güncelleyebilirsin.</p></div>
        <Link className="settings-page__back" to="/profile">← Profile dön</Link>
      </header>
      <div className="settings-page__layout">
        <nav className="settings-page__nav" aria-label="Ayarlar bölümleri">
          <a href="#profile-settings" className="settings-page__nav-item settings-page__nav-item--active">Profil bilgileri</a>
          <a href="#password-settings" className="settings-page__nav-item">Şifre ve giriş</a>
          <div className="settings-page__account-summary">
            <span>Hesap türü</span><strong>{profile.is_corporate ? 'Kurumsal hesap' : 'Bireysel hesap'}</strong><small>Mağaza ve profil bilgileriniz hesap türüne göre düzenlenir.</small>
          </div>
        </nav>
        <div className="settings-page__sections">
          <ProfileSettingsCard
            profile={profile}
            form={form}
            error={profileError}
            success={profileSuccess}
            saving={savingProfile}
            uploadingAvatar={uploadingAvatar}
            onAvatarChange={handleAvatarChange}
            onFieldChange={updateFormField}
            onSubmit={handleProfileSubmit}
          />
          <PasswordSettingsCard
            currentPassword={currentPassword}
            newPassword={newPassword}
            confirmPassword={confirmPassword}
            error={passwordError}
            success={passwordSuccess}
            saving={savingPassword}
            onCurrentPasswordChange={setCurrentPassword}
            onNewPasswordChange={setNewPassword}
            onConfirmPasswordChange={setConfirmPassword}
            onSubmit={handlePasswordSubmit}
          />
        </div>
      </div>
    </main>
  );
};
