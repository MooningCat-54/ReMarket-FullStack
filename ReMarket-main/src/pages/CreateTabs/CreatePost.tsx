// CreatePost.tsx
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { ProfileTabs } from '../../components/Profile/ProfileTabs';
import { Button } from '../../components/ui/Button';
import { GlassInput } from '../../components/ui/GlassInput';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/TextArea';
import { createCatalogModel, createProduct, getCatalogModels, getProduct, updateProduct, uploadImage, type CatalogModel, type Product } from '../../services/api';
import { getCategorySpecifications } from '../../data/categories';
import { combineListingContent, parseListingContent } from '../../data/listingContent';
import type { ProductCondition } from '../../data/listingCondition';
import { CategoryPicker } from '../../components/Categories/CategoryPicker';
import { CategorySpecifications } from '../../components/Categories/CategorySpecifications';
import { PurchaseRequestForm } from './PurchaseRequestForm';
import './CreatePost.css';

const CONDITION_OPTIONS: { value: ProductCondition; label: string }[] = [
  { value: 'new', label: 'Sıfır / Kapalı Kutu' },
  { value: 'used_good', label: 'İkinci El (Sorunsuz)' },
  { value: 'used_fair', label: 'İkinci El (Kusurlu / Kozmetik çizikli)' }
];

export const CreatePost: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const postType = searchParams.get('type') === 'request' ? 'demand' : 'supply';
  const editIdParam = searchParams.get('edit');
  const editId = editIdParam ? Number(editIdParam) : null;
  const isEditing = editId !== null && Number.isInteger(editId) && editId > 0;
  const invalidEditId = editIdParam !== null && !isEditing;
  const [editLoading, setEditLoading] = useState(isEditing);
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  
  // Form State'leri
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('1');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoFileName, setPhotoFileName] = useState('');
  const [catalogModels, setCatalogModels] = useState<CatalogModel[]>([]);
  const [modelSearch, setModelSearch] = useState('');
  const [manualBrand, setManualBrand] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualVariant, setManualVariant] = useState('');
  const [manualMpn, setManualMpn] = useState('');
  const [manualGtin, setManualGtin] = useState('');
  const [showManualModel, setShowManualModel] = useState(false);
  const [creatingModel, setCreatingModel] = useState(false);
  const [originalModelId, setOriginalModelId] = useState('');
  const [content, setContent] = useState('');
  const [specifications, setSpecifications] = useState<Record<string, string>>({});
  const [condition, setCondition] = useState<ProductCondition | ''>('');

  // UI State'leri
  const [loading, setLoading] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const navigate = useNavigate();

  useEffect(() => {
    if (!category) {
      return;
    }
    const loadCatalog = async () => {
      try {
        setCatalogModels(await getCatalogModels(category, modelSearch));
      } catch {
        setCatalogModels([]);
      }
    };
    void loadCatalog();
  }, [category, modelSearch]);

  const handlePhotoChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    setUploadingPhoto(true);
    try {
      const uploaded = await uploadImage(file, 'product');
      setPhotoUrl(uploaded.url);
      setPhotoFileName(file.name);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Görsel yüklenemedi.');
      event.target.value = '';
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleCreateManualModel = async () => {
    if (!manualName.trim() || !category) {
      setError('Yeni model için marka ve model adı zorunludur.');
      return;
    }
    setCreatingModel(true);
    setError(null);
    try {
      const created = await createCatalogModel({
        brand: manualBrand.trim() || 'Bilinmeyen marka',
        name: manualName.trim(),
        variant: manualVariant.trim() || null,
        mpn: manualMpn.trim() || null,
        gtin: manualGtin.trim() || null,
        category,
        specifications: null,
      });
      setOriginalModelId(String(created.id));
      setModelSearch(`${created.brand} ${created.name}`);
      setCatalogModels((current) => [
        created,
        ...current.filter((model) => model.id !== created.id),
      ]);
      setShowManualModel(false);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Model kataloğa eklenemedi.');
    } finally {
      setCreatingModel(false);
    }
  };

  useEffect(() => {
    if (!isEditing || editId === null) return;

    const loadProductForEdit = async () => {
      try {
        // Sunucu yalnızca sahibine/yetkiliye pasif ilanı da verir; sahiplik kontrolü sunucuda yapılır.
        const product = await getProduct(editId);

        if (product.user_id !== user?.id) {
          setError('Düzenlenecek ilan bulunamadı.');
          return;
        }

        const parsedContent = parseListingContent(product.content);
        setEditProduct(product);
        setTitle(product.title);
        setCategory(product.category);
        setPrice(String(product.start_price));
        setStock(String(product.stock_count));
        setPhotoUrl(product.photo_url || '');
        setOriginalModelId(product.original_model_id ? String(product.original_model_id) : '');
        setContent(parsedContent.description);

        const details = new Map(parsedContent.details.map((detail) => {
          const separatorIndex = detail.indexOf(':');
          return separatorIndex === -1
            ? [detail, '']
            : [detail.slice(0, separatorIndex).trim(), detail.slice(separatorIndex + 1).trim()];
        }));
        const conditionDetail = details.get('Ürün durumu');
        const foundCondition = CONDITION_OPTIONS.find((option) => option.value === product.condition)
          || CONDITION_OPTIONS.find((option) => option.label === conditionDetail);
        setCondition(foundCondition?.value || '');
        const specificationsForCategory = getCategorySpecifications(product.category);
        setSpecifications(Object.fromEntries(
          specificationsForCategory
            .filter((field) => details.has(field.label))
            .map((field) => [field.name, details.get(field.label) || ''])
        ));
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'İlan bilgileri yüklenemedi.');
      } finally {
        setEditLoading(false);
      }
    };

    void loadProductForEdit();
  }, [editId, isEditing, user?.id]);

  const postTabs = [
    { id: 'supply', label: 'Satış İlanı Ver' },
    { id: 'demand', label: 'Alım Talebi Aç' }
  ];
  const changePostType = (type: string) => {
    const nextParams = new URLSearchParams(searchParams);
    if (type === 'demand') nextParams.set('type', 'request');
    else nextParams.delete('type');
    setSearchParams(nextParams, { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!category) {
      setError('Devam etmek için bir kategori seçin.');
      return;
    }

    if (!user) {
      setError('İlan oluşturmak için lütfen önce giriş yapın.');
      return;
    }
    if (isEditing && !editProduct) {
      setError('Düzenlenecek ilan bilgileri yüklenemedi.');
      return;
    }

    setLoading(true);

    try {
      const selectedCategorySpecifications = getCategorySpecifications(category)
        .filter((field) => specifications[field.name]?.trim())
        .map((field) => `${field.label}: ${specifications[field.name].trim()}`);
      const conditionLabel = CONDITION_OPTIONS.find((option) => option.value === condition)?.label;
      const listingContent = combineListingContent(content, [
        ...(conditionLabel ? [`Ürün durumu: ${conditionLabel}`] : []),
        ...selectedCategorySpecifications
      ]);

      const productData = {
        title,
        category,
        start_price: parseFloat(price),
        condition: condition || null,
        stock_count: parseInt(stock, 10) || 1,
        photo_url: photoUrl,
        content: listingContent,
        ...(originalModelId ? { original_model_id: Number(originalModelId) } : {}),
      };

      if (isEditing && editProduct) {
        await updateProduct(editProduct.id, {
          ...productData,
          original_model_id: originalModelId ? Number(originalModelId) : null,
        });
      } else {
        await createProduct({
          ...productData,
          photo_url: photoUrl || undefined,
        });
      }

      navigate('/dashboard');
    } catch (postError) {
      setError(postError instanceof Error ? postError.message : 'İlan yayınlanırken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="create-post">
      <header className="create-post__header">
        <span className="create-post__eyebrow">{isEditing ? 'İlan yönetimi' : "ReMarket'te yeni bir başlangıç"}</span>
        <h1 className="create-post__title">
          {isEditing ? 'İlanı düzenle' : postType === 'supply' ? 'Satış ilanı oluştur' : 'Alım talebi oluştur'}
        </h1>
        <p className="create-post__desc">
          {isEditing
            ? 'İlan bilgilerini güncelle; değişiklikler kaydedildiğinde yayındaki ilanına yansır.'
            : postType === 'supply'
              ? 'Satmak istediğin ürünü tanıt, fiyatını ve durumunu belirt.'
              : 'Aradığın ürünü ve satın alma koşullarını paylaş; uygun satıcılar seninle iletişime geçsin.'}
        </p>
      </header>

      <div className="box-surface create-post__form-container">
        {!isEditing && (
          <div className="create-post__tabs">
            <ProfileTabs tabs={postTabs} activeTab={postType} onChange={changePostType} />
          </div>
        )}

        {editLoading && <div className="create-post__loading" role="status">İlan bilgileri yükleniyor...</div>}
        {invalidEditId && (
          <div className="create-post__error" role="alert">Düzenlemek için geçerli bir ilan numarası gerekli.</div>
        )}
        {error && (
          <div className="create-post__error" role="alert">
            {error}
          </div>
        )}

        {!editLoading && !invalidEditId && (!isEditing || editProduct) && (
        postType === 'demand' && !isEditing ? (
          <PurchaseRequestForm />
        ) : (
        <form className="create-post__form" onSubmit={handleSubmit}>
          <section className="create-post__section">
            <header className="create-post__section-heading">
              <span className="create-post__section-number">01</span>
              <div>
                <h2>Ürünü tanıt</h2>
                <p>Başlık ve kategori, ilanının doğru kişilere ulaşmasına yardımcı olur.</p>
              </div>
            </header>

          <div className="create-post__field">
            <label className="create-post__label" htmlFor="create-post-title">İlan başlığı</label>
            <GlassInput
              id="create-post-title"
              placeholder={isEditing ? 'İlan başlığı' : 'Örn: Temiz Ryzen 5 5600X Kutulu'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="create-post__field">
            <span className="create-post__label">Kategori</span>
            <CategoryPicker
              value={category}
              onChange={(nextCategory) => {
                setCategory(nextCategory);
                setCatalogModels([]);
                setOriginalModelId('');
                setModelSearch('');
                setShowManualModel(false);
                setSpecifications({});
                setCondition('');
              }}
            />
          </div>
          {category && (
            <div className="create-post__field">
              <label className="create-post__label" htmlFor="create-post-original-model">
                Orijinal ürün modeli <small>(isteğe bağlı)</small>
              </label>
              <GlassInput
                id="create-post-model-search"
                placeholder="Daha önce girilen veya katalogdaki modeli ara"
                value={modelSearch}
                onChange={(event) => setModelSearch(event.target.value)}
              />
              <Select
                id="create-post-original-model"
                value={originalModelId}
                onChange={(event) => setOriginalModelId(event.target.value)}
                placeholder={catalogModels.length ? 'Doğrulanmış veya önerilen modeli seçin' : 'Eşleşen model bulunamadı'}
                options={catalogModels.map((model) => ({
                  value: String(model.id),
                  label: `${model.brand} ${model.name}${model.variant ? ` ${model.variant}` : ''}${model.verified ? '' : ' · doğrulama bekliyor'}`,
                }))}
              />
              <span className="create-post__hint">
                Başlıkla değil, marka ve model bilgisiyle eşleşen katalog kaydı seçilir.
              </span>
              <button
                type="button"
                className="create-post__manual-model-toggle"
                onClick={() => setShowManualModel((current) => !current)}
              >
                {showManualModel ? 'Model ekleme alanını kapat' : 'Aradığım model katalogda yok'}
              </button>

              {showManualModel && (
                <div className="create-post__manual-model">
                  <div className="create-post__field-row">
                    <div className="create-post__field">
                      <label className="create-post__label" htmlFor="manual-model-brand">Marka</label>
                      <GlassInput id="manual-model-brand" value={manualBrand} onChange={(event) => setManualBrand(event.target.value)} placeholder="Örn: Lenovo" />
                    </div>
                    <div className="create-post__field">
                      <label className="create-post__label" htmlFor="manual-model-name">Model</label>
                      <GlassInput id="manual-model-name" value={manualName} onChange={(event) => setManualName(event.target.value)} placeholder="Örn: ThinkPad T14 Gen 3" required />
                    </div>
                  </div>
                  <div className="create-post__field-row">
                    <div className="create-post__field">
                      <label className="create-post__label" htmlFor="manual-model-variant">Varyant <small>(isteğe bağlı)</small></label>
                      <GlassInput id="manual-model-variant" value={manualVariant} onChange={(event) => setManualVariant(event.target.value)} placeholder="Örn: 21HD001TRT" />
                    </div>
                    <div className="create-post__field">
                      <label className="create-post__label" htmlFor="manual-model-mpn">MPN <small>(isteğe bağlı)</small></label>
                      <GlassInput id="manual-model-mpn" value={manualMpn} onChange={(event) => setManualMpn(event.target.value)} placeholder="Üretici parça numarası" />
                    </div>
                  </div>
                  <div className="create-post__field">
                    <label className="create-post__label" htmlFor="manual-model-gtin">GTIN / UPC <small>(isteğe bağlı)</small></label>
                    <GlassInput id="manual-model-gtin" value={manualGtin} onChange={(event) => setManualGtin(event.target.value)} placeholder="Barkod veya GTIN" />
                  </div>
                  <button
                    type="button"
                    className="create-post__manual-model-submit"
                    disabled={creatingModel}
                    onClick={() => void handleCreateManualModel()}
                  >
                    {creatingModel ? 'Modele ekleniyor...' : 'Yeni modeli kataloğa ekle'}
                  </button>
                  <span className="create-post__hint">Manuel eklenen model doğrulama bekleyecek şekilde kaydedilir.</span>
                </div>
              )}
            </div>
          )}
          </section>

          {category && (
            <section className="create-post__section">
              <header className="create-post__section-heading">
                <span className="create-post__section-number">02</span>
                <div>
                  <h2>Ürün detayları</h2>
                  <p>Özellikler isteğe bağlıdır; eklemek alıcıların ürünü değerlendirmesini kolaylaştırır.</p>
                </div>
              </header>
              <CategorySpecifications
                category={category}
                values={specifications}
                onChange={(name, value) => setSpecifications((current) => ({ ...current, [name]: value }))}
              />
              <div className="create-post__field create-post__field--compact">
                <label className="create-post__label" htmlFor="create-post-condition">Ürün durumu</label>
                <Select
                  id="create-post-condition"
                  options={CONDITION_OPTIONS}
                  value={condition}
                  onChange={(event) => setCondition(
                    CONDITION_OPTIONS.find((option) => option.value === event.target.value)?.value || ''
                  )}
                  placeholder="Ürün durumunu seçin..."
                  required
                />
              </div>
            </section>
          )}

          <section className="create-post__section">
            <header className="create-post__section-heading">
              <span className="create-post__section-number">{category ? '03' : '02'}</span>
              <div>
                <h2>{isEditing ? 'Fiyat ve açıklama' : 'Fiyat ve açıklama'}</h2>
                <p>İlanını tamamlamak için fiyat, görsel ve açıklama bilgilerini gir.</p>
              </div>
            </header>

          <div className="create-post__field-row">
            <div className="create-post__field">
              <label className="create-post__label" htmlFor="create-post-price">
                {isEditing ? 'Fiyat (₺)' : 'Satış fiyatı (₺)'}
              </label>
              <GlassInput 
                id="create-post-price"
                type="number"
                placeholder="0.00" 
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                min="0.01"
                step="0.01"
                required 
              />
            </div>

            <div className="create-post__field">
              <label className="create-post__label" htmlFor="create-post-stock">
                Stok / Adet
              </label>
              <GlassInput
                id="create-post-stock"
                type="number"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                min="1"
              />
            </div>
          </div>

          <div className="create-post__field">
            <label className="create-post__label" htmlFor="create-post-photo">Ürün görseli</label>
            <label className="create-post__file">
              <input
                id="create-post-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => void handlePhotoChange(event)}
                disabled={uploadingPhoto}
              />
              <span>{uploadingPhoto ? 'Görsel yükleniyor...' : photoFileName || 'Bilgisayardan görsel seç'}</span>
            </label>
            {photoUrl ? (
              <img className="create-post__photo-preview" src={photoUrl} alt="Seçilen ürün görseli" />
            ) : (
              <span className="create-post__hint">JPG, PNG veya WebP · En fazla 5 MB</span>
            )}
          </div>

          <div className="create-post__field">
            <label className="create-post__label" htmlFor="create-post-content">Açıklama</label>
            <Textarea 
              id="create-post-content"
              placeholder={isEditing ? 'İlan açıklaması' : "Ürünün kutusu, faturası, kullanım geçmişi vb. detayları yazın."}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
            />
            <span className="create-post__hint">Ürünün durumunu, teslimat seçeneklerini ve varsa kusurlarını belirt.</span>
          </div>
          </section>

          <footer className="create-post__footer">
            <div className="create-post__footer-info">
              <p className="create-post__footer-note">
                {isEditing ? 'Kaydedilen değişiklikler ilanına yansıtılır.' : 'İlanını yayınlamadan önce bilgileri kontrol edebilirsin.'}
              </p>
              <Link className="create-post__cancel" to="/dashboard">Vazgeç</Link>
            </div>
          <Button
            variant="primary" 
            size="lg" 
            className="create-post__submit"
            type="submit"
            disabled={loading || uploadingPhoto}
          >
            {loading
            ? (isEditing ? 'Kaydediliyor...' : 'Yayınlanıyor...')
            : isEditing
              ? 'Değişiklikleri kaydet'
              : 'İlanı Yayınla'
            }
          </Button>
          </footer>

        </form>
        ))}
      </div>

    </main>
  );
};