# ReMarket — Elektronik ve İkinci El Teknoloji Pazar Yeri, Açık Artırma ve Alım Talebi Platformu

ReMarket; bilgisayar donanımları, elektronik cihazlar ve küçük ev aletleri odağında **bireysel** ve **kurumsal** kullanıcıları bir araya getiren tam yığın (full-stack) bir pazar yeri platformudur.

Geleneksel ikinci el ilan sitelerinden farklı olarak ReMarket; sabit fiyatlı kurumsal satışları, bireysel satıcılar için **açık artırma (mezat)** sistemini, doğrulanmış ürün kataloğu üzerinden **tarihsel fiyat takibini**, alıcıların bütçe ve teslimat kriterleriyle oluşturabildiği **alım taleplerini (Purchase Requests)** ve ilan/talep bağlamlı mesajlaşmayı tek bir çatı altında birleştirir.

---

## Temel Özellikler

* **Dinamik Kategori ve Teknik Özellik Şeması:** Bilgisayar bileşenleri, hazır sistemler, çevre birimleri, ağ ürünleri, mobil cihazlar ve küçük ev aletleri dahil **32 alt kategoriye** özel dinamik teknik özellik alanları (işlemci soketi, GPU bellek kapasitesi, kahve makinesi türü vb.) ve 3 seviyeli ürün durumu sınıflandırması (`new`, `used_good`, `used_fair`).
* **Açık Artırma (Mezat) Mekanizması:** Bireysel ilanlara başlangıç fiyatının ve mevcut en yüksek teklifin üzerinde teklif verme; teklif kabul edildiğinde diğer tekliflerin atomik olarak reddedilmesi ve ilanın otomatik pasife çekilmesi. (Kurumsal mağaza ilanları sabit fiyatlıdır ve teklife kapalıdır.)
* **Doğrulanmış Katalog & Tarihsel Fiyat Grafiği:** Unicode NFKD normalizasyonlu ürün kataloğu (`ProductModel`) ve kabul edilen açık artırma tekliflerinden otomatik beslenen tarihsel piyasa fiyatı takibi (`PriceHistory`).
* **Alım Talepleri (Purchase Requests):** Alıcıların adet, azami bütçe, ürün durumu tercihi, teslimat konumu ve son tarih belirterek talep ilanı açabilmesi. Kurumsal hesaplara özel fatura gereksinimi (`invoice_required`) desteği.
* **Kurumsal Mağaza ve Sosyal Etkileşim:** Kurumsal mağaza yönetimi (`/store-management`), mağaza puanlama sistemi, profil takibi ve favori ilan listeleri.
* **Bağlamlı Mesajlaşma:** Doğrudan ilgili ürün ilanı (`product_id`) veya alım talebi (`request_id`) üzerinden başlatılan alıcı-satıcı sohbetleri.
* **Yönetici (Admin) Moderasyon Paneli:** Kullanıcı hesaplarını askıya alma/aktifleştirme, uygunsuz ilanları engelleme (`admin_blocked`) ve şikâyet kayıtlarını yönetme.

---

## Teknoloji Yığını

### Ön Yüz (`ReMarket-main`)
* **Çatı & Dil:** React 19.2, TypeScript ~6.0, Vite 8.3 (React Compiler destekli)
* **Yönlendirme:** React Router DOM 7.18
* **Mimari:** Context API tabanlı merkezi kimlik katmanı (`src/auth/`), `BroadcastChannel` ile çoklu sekme oturum senkronizasyonu, otomatik CSRF ve sessiz token yenileme destekli merkezi HTTP istemcisi (`src/services/api.ts`).

### Arka Yüz (`RM-Backend-main`)
* **Çatı & Sunucu:** FastAPI, Uvicorn (ASGI), Pydantic v2 (`extra="forbid"` katı şema doğrulama)
* **Veritabanı:** SQLAlchemy ORM, SQLite (`ReMarket.db`, yabancı anahtar kısıtları etkin ve başlangıçta otomatik şema yükseltme destekli)
* **Güvenlik & Medya:** Argon2id parola özetleme, HttpOnly/SameSite çerez tabanlı JWT + rotasyonlu Refresh Token, Pillow tabanlı görsel doğrulama ve EXIF temizliği.

---

## Güvenlik Mimarisi

Platform, OWASP Top 10 standartlarına uygun olarak uçtan uca sertleştirilmiştir:

* **Çerez Tabanlı Oturum & Token Rotasyonu:** `localStorage` üzerinde hassas veri tutulmaz. Kısa ömürlü (15 dk) `rm_access` JWT ve 256-bit opak `rm_refresh` (7 gün / mutlak maks. 30 gün) `HttpOnly` çerezlerde saklanır. Her yenilemede refresh token döndürülür; iptal edilmiş bir token'ın yeniden kullanımı tespit edildiğinde oturum ailesinin tamamı iptal edilir.
* **Çok Katmanlı CSRF Koruması:** `SameSite=Lax` çerez politikası, yazma isteklerinde (`POST`, `PATCH`, `DELETE`) sabit zamanlı `X-CSRF-Token` doğrulaması ve kimlik uçlarında `X-Requested-With` zorunluluğu.
* **Parola Güvenliği & Oturum İptali:** Parolalar **Argon2id** ile saklanır. Şifre değişimi, askıya alma veya tüm cihazlardan çıkış işlemlerinde `token_version` artırılarak eski erişim belirteçleri anında geçersiz kılınır.
* **Sunucu Taraflı RBAC ve IDOR Koruması:** Kimlik ve rol (`user` / `admin`) bilgileri istemci gövdesinden değil, doğrudan sunucu oturumundan ve veritabanından doğrulanır.
* **Güvenli Dosya Yükleme:** Yalnızca giriş yapmış kullanıcılar görsel yükleyebilir. Dosyalar Pillow ile çözümlenerek yalnızca gerçek JPEG, PNG ve WebP içerikleri kabul edilir; EXIF/GPS meta verileri ve gizli veriler (polyglot) temizlenmek üzere görseller yeniden kodlanır, 5 MB ve 25 megapiksel sınırları uygulanır.
* **Enjeksiyon ve İstek Sertleştirmesi:** Arama sorgularında `LIKE` joker karakter kaçışı (`escape_like`), sıkı CORS origin listesi, güvenlik yanıt başlıkları (CSP, HSTS, `X-Frame-Options`, `nosniff`), 256 KB JSON gövde sınırı ve kayan pencereli rate limiting.

---

## Proje Yapısı

```text
.
├── RM-Backend-main/              # FastAPI Arka Yüz Uygulaması
│   ├── routers/                  # Modüler API yönlendiricileri (9 router)
│   │   ├── auth.py               # Kayıt, giriş, çerez yönetimi, token rotasyonu
│   │   ├── products.py           # İlan CRUD ve tarihsel fiyat geçmişi
│   │   ├── bids.py               # Açık artırma teklifleri ve atomik teklif kabulü
│   │   ├── purchase_requests.py  # Alım talepleri yönetimi
│   │   ├── catalog.py            # Doğrulanmış ürün kataloğu ve seed verisi
│   │   ├── profiles.py           # Profil, mağaza puanlama, takip ve favoriler
│   │   ├── conversations.py      # İlan/talep bağlamlı mesajlaşma
│   │   ├── admin.py              # Yönetici moderasyon uç noktaları
│   │   └── uploads.py            # Doğrulanmış görsel yükleme servisi
│   ├── tests/                    # 62 otomatik güvenlik ve yetkilendirme testi
│   ├── config.py                 # Ortam değişkenleri ve güvenlik yapılandırması
│   ├── security.py               # Argon2id, JWT, refresh token ve çerez işlemleri
│   ├── deps.py                   # Oturum, rol (require_admin) ve CSRF bağımlılıkları
│   ├── rate_limit.py             # Kayan pencereli hız sınırlayıcı
│   ├── schemas.py                # Katı Pydantic doğrulama şemaları
│   ├── media.py                  # Görsel URL ve dosya doğrulama yardımcıları
│   ├── models.py                 # 13 ilişkisel SQLAlchemy veritabanı modeli
│   ├── database.py               # SQLite bağlantısı ve otomatik şema yükseltme
│   ├── startup.py                # Başlangıç görevleri (şema, parola geçişi, katalog)
│   ├── create_admin.py           # CLI üzerinden admin rolü atama/alma aracı
│   └── main.py                   # Uygulama giriş noktası ve ara katmanlar
│
└── ReMarket-main/                # React + TypeScript Ön Yüz Uygulaması
    └── src/
        ├── auth/                 # AuthContext, AuthProvider, useAuth, RequireAuth
        ├── services/api.ts       # Merkezi REST API istemcisi ve tip sözleşmeleri
        ├── data/                 # 32 alt kategori şeması ve ürün durumu tanımları
        ├── pages/                # 13 sayfa bileşeni (Marketplace, LiveAuction, Admin vb.)
        └── components/           # Yeniden kullanılabilir arayüz bileşenleri