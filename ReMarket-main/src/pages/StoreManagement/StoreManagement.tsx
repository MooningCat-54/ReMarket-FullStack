import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { StoreInventory } from '../../components/StoreManagement/StoreInventory';
import { StoreProfileEditor, type StoreForm } from '../../components/StoreManagement/StoreProfileEditor';
import {
  deleteProduct,
  getMyProducts,
  getUserProfile,
  updateProduct,
  updateUserProfile,
  uploadImage,
  type Product,
  type UserProfile,
} from '../../services/api';
import './StoreManagement.css';

export const StoreManagement: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState<StoreForm>({ full_name: '', bio: '', banner_url: '', store_address: '' });
  const [loading, setLoading] = useState(true);
  const [savingStore, setSavingStore] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [pendingProductId, setPendingProductId] = useState<number | null>(null);
  const [managementError, setManagementError] = useState<string | null>(null);
  const { user, replaceUser } = useAuth();
  const userId = user?.id ?? 0;
  const activeProducts = useMemo(() => products.filter((product) => product.is_active), [products]);
  const pausedProducts = products.length - activeProducts.length;
  const totalStock = activeProducts.reduce((total, product) => total + Math.max(product.stock_count, 0), 0);

  const loadStore = useCallback(async () => {
    if (!Number.isInteger(userId) || userId <= 0) {
      setProfileError('Mağaza yönetimini açmak için önce giriş yapmalısın.');
      setLoading(false);
      return;
    }
    setProfileError(null);
    setProductsError(null);
    try {
      const [storeProfile, ownProducts] = await Promise.all([getUserProfile(userId), getMyProducts()]);
      setProfile(storeProfile);
      setForm({
        full_name: storeProfile.full_name || '',
        bio: storeProfile.bio || '',
        banner_url: storeProfile.banner_url || '',
        store_address: storeProfile.store_address || '',
      });
      setProducts(ownProducts);
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : 'Mağaza bilgileri yüklenemedi.';
      setProfileError(message);
      setProductsError(message);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    const fetchStore = async () => {
      await loadStore();
    };
    void fetchStore();
  }, [loadStore]);

  const handleStoreSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);
    if (!profile || !form.full_name.trim()) {
      setProfileError('Mağaza adı zorunludur.');
      return;
    }
    setSavingStore(true);
    try {
      const updatedProfile = await updateUserProfile(userId, {
        username: profile.username,
        full_name: form.full_name.trim(),
        phone: profile.phone ?? null,
        bio: form.bio.trim() || null,
        avatar_url: profile.avatar_url ?? null,
        banner_url: form.banner_url.trim() || null,
        store_address: form.store_address.trim() || null,
      });
      setProfile(updatedProfile);
      setForm({
        full_name: updatedProfile.full_name || '',
        bio: updatedProfile.bio || '',
        banner_url: updatedProfile.banner_url || '',
        store_address: updatedProfile.store_address || '',
      });
      if (user) replaceUser({ ...user, ...updatedProfile, role: user.role, email: updatedProfile.email ?? user.email });
      setProfileSuccess('Mağaza bilgileri kaydedildi.');
    } catch (saveError) {
      setProfileError(saveError instanceof Error ? saveError.message : 'Mağaza bilgileri kaydedilemedi.');
    } finally {
      setSavingStore(false);
    }
  };

  const handleToggleActive = async (product: Product) => {
    setManagementError(null);
    setPendingProductId(product.id);
    try {
      const updated = await updateProduct(product.id, { is_active: !product.is_active });
      setProducts((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (actionError) {
      setManagementError(actionError instanceof Error ? actionError.message : 'İlan durumu güncellenemedi.');
    } finally {
      setPendingProductId(null);
    }
  };

  const handleDelete = async (product: Product) => {
    setManagementError(null);
    setPendingProductId(product.id);
    try {
      await deleteProduct(product.id);
      setProducts((current) => current.filter((item) => item.id !== product.id));
    } catch (actionError) {
      setManagementError(actionError instanceof Error ? actionError.message : 'İlan silinemedi.');
    } finally {
      setPendingProductId(null);
    }
  };

  const updateForm = (field: keyof StoreForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setProfileError(null);
    setProfileSuccess(null);
  };

  const handleBannerChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setProfileError(null);
    setUploadingBanner(true);
    try {
      const uploaded = await uploadImage(file, 'banner');
      setForm((current) => ({ ...current, banner_url: uploaded.url }));
    } catch (uploadError) {
      setProfileError(uploadError instanceof Error ? uploadError.message : 'Kapak görseli yüklenemedi.');
      event.target.value = '';
    } finally {
      setUploadingBanner(false);
    }
  };

  if (loading) {
    return <main className="store-management"><p className="store-management__state" role="status">Mağaza bilgileri yükleniyor...</p></main>;
  }

  if (profileError && !profile) {
    return <main className="store-management"><section className="store-management__state store-management__state--error" role="alert"><h1>Mağaza yönetimi açılamadı</h1><p>{profileError}</p><Link to="/auth">Giriş sayfasına git</Link></section></main>;
  }

  if (!profile?.is_corporate) {
    return <main className="store-management"><section className="store-management__state"><span className="store-management__eyebrow">Kurumsal hesap</span><h1>Mağaza yönetimi kurumsal hesaplar içindir</h1><p>Bireysel ilanlarını dashboard üzerinden yönetebilirsin.</p><Link to="/dashboard">Dashboard'a git</Link></section></main>;
  }

  return (
    <main className="store-management">
      <header className="store-management__header">
        <div><span className="store-management__eyebrow">Kurumsal çalışma alanı</span><h1>Mağaza yönetimi</h1><p>Mağaza vitrinin ve ürün ilanların için genel bakış.</p></div>
        <div className="store-management__header-actions"><Link className="store-management__secondary-action" to="/messages">Mesaj kutusu</Link><Link className="store-management__primary-action" to="/create">Yeni ilan <span aria-hidden="true">+</span></Link></div>
      </header>
      <section className="store-management__summary" aria-label="Mağaza özeti">
        <article className="store-management__metric"><span>Toplam ilan</span><strong>{products.length}</strong><small>Mağazaya ait ilanlar</small></article>
        <article className="store-management__metric store-management__metric--active"><span>Yayında</span><strong>{activeProducts.length}</strong><small>Piyasada görünür</small></article>
        <article className="store-management__metric"><span>Duraklatıldı</span><strong>{pausedProducts}</strong><small>Geçici olarak gizli</small></article>
        <article className="store-management__metric"><span>Yayındaki stok</span><strong>{totalStock}</strong><small>Aktif ilanlardaki adet toplamı</small></article>
      </section>
      <StoreProfileEditor
        form={form}
        error={profileError}
        success={profileSuccess}
        saving={savingStore}
        uploadingBanner={uploadingBanner}
        onBannerChange={handleBannerChange}
        onChange={updateForm}
        onSubmit={handleStoreSave}
      />
      <StoreInventory
        products={products}
        productsError={productsError}
        managementError={managementError}
        pendingProductId={pendingProductId}
        onToggleActive={handleToggleActive}
        onDelete={handleDelete}
      />
    </main>
  );
};
