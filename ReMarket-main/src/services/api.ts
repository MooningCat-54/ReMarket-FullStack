const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';

// ─── Oturum çekirdeği ──────────────────────────────────────────────────────────────────────────────
// Access/refresh token'lar HttpOnly çerezlerde durur; JavaScript onlara ERİŞEMEZ (XSS ile çalınamaz).
// Burada yalnızca CSRF token'ı bellekte tutulur (localStorage'a ASLA yazılmaz).
let csrfToken: string | null = null;
let sessionActive = false;
let sessionExpiredHandler: (() => void) | null = null;
let refreshInFlight: Promise<AuthSession | null> | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

export function setSessionActive(active: boolean): void {
  sessionActive = active;
  if (!active) csrfToken = null;
}

interface RequestOptions {
  method?: string;
  json?: unknown;
  body?: BodyInit;
  /** true ise 401'de otomatik oturum yenileme denenmez (login/refresh gibi uçlar için). */
  noRetry?: boolean;
}

function rawFetch(path: string, options: RequestOptions = {}): Promise<Response> {
  const headers = new Headers({ Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' });
  if (options.json !== undefined) headers.set('Content-Type', 'application/json');
  const method = (options.method ?? 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD' && csrfToken) headers.set('X-CSRF-Token', csrfToken);
  return fetch(`${API_URL}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: options.json !== undefined ? JSON.stringify(options.json) : options.body,
  });
}

async function createApiError(response: Response, fallback: string): Promise<Error> {
  let detail = '';
  const body = await response.text();

  if (body) {
    try {
      const payload: unknown = JSON.parse(body);
      if (payload && typeof payload === 'object' && 'detail' in payload) {
        const value = payload.detail;
        if (typeof value === 'string') {
          detail = value;
        } else if (Array.isArray(value)) {
          // FastAPI doğrulama hataları: [{loc, msg}] → okunabilir tek satır
          detail = value
            .map((item) => (item && typeof item === 'object' && 'msg' in item ? String(item.msg) : ''))
            .filter(Boolean)
            .join(' ');
        } else {
          detail = JSON.stringify(value);
        }
      } else if (payload && typeof payload === 'object' && 'message' in payload) {
        const value = payload.message;
        detail = typeof value === 'string' ? value : JSON.stringify(value);
      }
    } catch {
      detail = body;
    }
  }

  const statusText = `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}`;
  return new Error(detail || `${statusText}: ${fallback}`);
}

/** Süresi dolan access token'ı refresh çerezi ile yeniler. Aynı anda tek istek gider (single-flight). */
function refreshSession(): Promise<AuthSession | null> {
  refreshInFlight ??= (async () => {
    const response = await rawFetch('/api/auth/refresh', { method: 'POST', noRetry: true });
    if (response.ok) {
      const session: AuthSession = await response.json();
      csrfToken = session.csrf_token;
      return session;
    }
    // Başka bir sekme token'ı az önce döndürdüyse yeni çerezler zaten tarayıcıda: oturumu /me ile geri al.
    if (response.headers.get('X-Error-Code') === 'refresh_rotated') {
      const me = await rawFetch('/api/auth/me', { noRetry: true });
      if (me.ok) {
        const session: AuthSession = await me.json();
        csrfToken = session.csrf_token;
        return session;
      }
    }
    return null;
  })().finally(() => { refreshInFlight = null; });
  return refreshInFlight;
}

async function request(path: string, options: RequestOptions, fallback: string): Promise<Response> {
  let response = await rawFetch(path, options);

  if (response.status === 401 && !options.noRetry && sessionActive) {
    const session = await refreshSession();
    if (session) {
      response = await rawFetch(path, options);
    } else {
      sessionActive = false;
      csrfToken = null;
      sessionExpiredHandler?.();
    }
  } else if (response.status === 403 && response.headers.get('X-Error-Code') === 'csrf_invalid' && !options.noRetry) {
    // Başka sekmede oturum yenilenmiş olabilir; CSRF token'ını eşitleyip bir kez daha dene.
    const me = await rawFetch('/api/auth/me', { noRetry: true });
    if (me.ok) {
      csrfToken = (await me.json()).csrf_token;
      response = await rawFetch(path, options);
    }
  }

  if (!response.ok) throw await createApiError(response, fallback);
  return response;
}

async function getJson<T>(path: string, fallback: string, options: RequestOptions = {}): Promise<T> {
  return (await request(path, options, fallback)).json();
}

async function send(path: string, fallback: string, options: RequestOptions = {}): Promise<void> {
  await request(path, options, fallback);
}

// ─── Tipler ────────────────────────────────────────────────────────────────────────────────────────

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  is_corporate?: boolean;
  privacy_notice_acknowledged: boolean;
  marketing_consent?: boolean;
}

export type UserRole = 'user' | 'admin';

/** Sunucunun doğruladığı oturum sahibi. Kimlik ve rol için TEK doğruluk kaynağı budur. */
export interface AuthUser {
  id: number;
  username: string;
  full_name: string;
  email: string;
  phone?: string | null;
  avatar_url?: string | null;
  banner_url?: string | null;
  bio?: string | null;
  store_address?: string | null;
  is_corporate: boolean;
  role: UserRole;
  created_at: string;
}

export interface AuthSession {
  user: AuthUser;
  csrf_token: string;
}

export interface ProductCreateData {
  title: string;
  content: string;
  category: string;
  start_price: number;
  condition?: 'new' | 'used_good' | 'used_fair' | null;
  stock_count?: number;
  photo_url?: string;
  original_model_id?: number;
}

export interface Product {
  id: number;
  user_id: number;
  title: string;
  content: string;
  category: string;
  start_price: number;
  condition?: 'new' | 'used_good' | 'used_fair' | null;
  stock_count: number;
  photo_url?: string | null;
  original_model_id?: number | null;
  seller_is_corporate?: boolean;
  is_active: boolean;
  admin_blocked?: boolean;
  start_date: string;
}

export interface ProductUpdateData {
  title?: string;
  content?: string;
  category?: string;
  start_price?: number;
  condition?: 'new' | 'used_good' | 'used_fair' | null;
  stock_count?: number;
  photo_url?: string | null;
  is_active?: boolean;
  original_model_id?: number | null;
}

export interface UserProfile {
  id: number;
  username: string;
  full_name: string;
  // email/phone yalnızca kendi profilinde (veya admin için) döner; herkese açık profilde YOKTUR.
  email?: string;
  phone?: string | null;
  avatar_url?: string | null;
  banner_url?: string | null;
  bio?: string | null;
  store_address?: string | null;
  is_corporate: boolean;
  created_at: string;
}

export interface UserProfileUpdateData {
  username: string;
  full_name: string;
  phone: string | null;
  bio: string | null;
  avatar_url: string | null;
  banner_url?: string | null;
  store_address?: string | null;
}

export interface StoreRatingSummary {
  average: number;
  count: number;
  user_rating: number | null;
}

export interface ProfileFollowStatus {
  following: boolean;
  followers_count: number;
}

export interface FavoriteProductsUpdate {
  product_ids: number[];
  ignored_product_ids: number[];
}

export interface PasswordUpdateData {
  current_password: string;
  new_password: string;
}

export interface Conversation {
  id: number;
  product_id?: number | null;
  product_title?: string | null;
  request_id?: number | null;
  request_title?: string | null;
  other_user_id: number;
  other_user_name: string;
  last_message?: string | null;
  updated_at: string;
  unread_count: number;
}

export interface ConversationCreateData {
  recipient_id: number;
  product_id?: number;
  request_id?: number;
}

export interface PurchaseRequest {
  id: number;
  user_id: number;
  title: string;
  content: string;
  category: string;
  quantity: number;
  max_budget?: number | null;
  condition_preference: 'any' | 'new' | 'used';
  delivery_location?: string | null;
  required_by?: string | null;
  invoice_required: boolean;
  requester_is_corporate: boolean;
  is_active: boolean;
  start_date: string;
}

export interface PurchaseRequestCreateData {
  title: string;
  content: string;
  category: string;
  quantity: number;
  max_budget?: number | null;
  condition_preference: 'any' | 'new' | 'used';
  delivery_location?: string | null;
  required_by?: string | null;
  invoice_required?: boolean;
}

export interface Message {
  id: number;
  conversation_id: number;
  sender_id: number;
  content: string;
  created_at: string;
}

export interface MessageCreateData {
  conversation_id: number;
  content: string;
}

export interface AdminUser {
  id: number;
  username: string;
  full_name: string;
  email: string;
  is_corporate: boolean;
  is_active: boolean;
  role: UserRole;
  created_at: string;
}

export interface AdminReport {
  id: number;
  reporter_id: number;
  target_type: 'product' | 'user';
  target_id: number;
  reason: string;
  status: 'pending' | 'reviewed' | 'dismissed';
  created_at: string;
}

export interface Bid {
  id: number;
  product_id: number;
  user_id: number;
  amount: number;
  message?: string | null;
  created_at: string;
  status?: 'pending' | 'accepted' | 'not_selected';
}

export interface AcceptBidResponse {
  accepted_bid: Bid;
  product: Product;
}

export interface BidCreateData {
  product_id: number;
  amount: number;
  message?: string;
}

export interface CatalogModel {
  id: number;
  brand: string;
  name: string;
  variant?: string | null;
  mpn?: string | null;
  gtin?: string | null;
  aliases?: string | null;
  verified?: boolean;
  category: string;
  specifications?: string | null;
}

export interface PriceHistoryPoint {
  id: number;
  sale_price: number;
  condition?: string | null;
  sold_at: string;
}

export interface PriceHistoryResponse {
  model: CatalogModel | null;
  points: PriceHistoryPoint[];
}

export interface UploadedImage {
  url: string;
  filename: string;
}

// ─── Kimlik doğrulama ──────────────────────────────────────────────────────────────────────────────

export async function loginUser(credentials: LoginCredentials): Promise<AuthSession> {
  const session = await getJson<AuthSession>('/api/auth/login', 'Giriş başarısız.', {
    method: 'POST', json: credentials, noRetry: true,
  });
  csrfToken = session.csrf_token;
  sessionActive = true;
  return session;
}

export async function registerUser(userData: RegisterData): Promise<void> {
  await send('/api/auth/register', 'Kayıt başarısız.', { method: 'POST', json: userData, noRetry: true });
}

export async function logoutUser(): Promise<void> {
  try {
    await send('/api/auth/logout', 'Çıkış yapılamadı.', { method: 'POST', noRetry: true });
  } finally {
    setSessionActive(false);
  }
}

export async function logoutAllDevices(): Promise<void> {
  try {
    await send('/api/auth/logout-all', 'Çıkış yapılamadı.', { method: 'POST', noRetry: true });
  } finally {
    setSessionActive(false);
  }
}

/** Sayfa yüklenince çerezlerdeki oturumu sunucuya sorarak geri yükler. Oturum yoksa null döner. */
export async function restoreSession(): Promise<AuthSession | null> {
  const me = await rawFetch('/api/auth/me', { noRetry: true });
  if (me.ok) {
    const session: AuthSession = await me.json();
    csrfToken = session.csrf_token;
    sessionActive = true;
    return session;
  }
  if (me.status !== 401) throw await createApiError(me, 'Oturum bilgisi alınamadı.');
  const refreshed = await refreshSession();
  sessionActive = refreshed !== null;
  return refreshed;
}

export async function requestPasswordReset(email: string): Promise<void> {
  await send('/api/password-reset', 'Şifre sıfırlama isteği gönderilemedi.', {
    method: 'POST', json: { email }, noRetry: true,
  });
}

export async function updateUserPassword(passwordData: PasswordUpdateData): Promise<AuthSession> {
  const session = await getJson<AuthSession>('/api/auth/change-password', 'Şifre güncellenemedi.', {
    method: 'POST', json: passwordData,
  });
  csrfToken = session.csrf_token; // şifre değişince oturum yenilenir; yeni CSRF token'ı al
  return session;
}

// ─── Katalog ───────────────────────────────────────────────────────────────────────────────────────

export function getCatalogModels(category?: string, query?: string): Promise<CatalogModel[]> {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (query?.trim()) params.set('q', query.trim());
  const search = params.size ? `?${params.toString()}` : '';
  return getJson(`/api/catalog/models${search}`, 'Orijinal ürün kataloğu yüklenemedi.');
}

export function createCatalogModel(model: Omit<CatalogModel, 'id'>): Promise<CatalogModel> {
  return getJson('/api/catalog/models', 'Model kataloğa eklenemedi.', { method: 'POST', json: model });
}

// ─── Ürünler ───────────────────────────────────────────────────────────────────────────────────────

export function getProducts(): Promise<Product[]> {
  return getJson('/api/products', 'Ürünler yüklenemedi.');
}

/** Oturum sahibinin TÜM ilanları (pasif ve satılmış olanlar dahil). */
export function getMyProducts(): Promise<Product[]> {
  return getJson('/api/products/mine', 'İlanların yüklenemedi.');
}

export function getProduct(productId: number): Promise<Product> {
  return getJson(`/api/products/${productId}`, 'İlan bilgileri yüklenemedi.');
}

export function getProductPriceHistory(productId: number): Promise<PriceHistoryResponse> {
  return getJson(`/api/products/${productId}/price-history`, 'Fiyat geçmişi yüklenemedi.');
}

export function createProduct(productData: ProductCreateData): Promise<{ message: string; product_id: number; title: string }> {
  return getJson('/api/products', 'Ürün oluşturulamadı.', { method: 'POST', json: productData });
}

export function updateProduct(productId: number, productData: ProductUpdateData): Promise<Product> {
  return getJson(`/api/products/${productId}`, 'İlan güncellenemedi.', { method: 'PATCH', json: productData });
}

export function deleteProduct(productId: number): Promise<void> {
  return send(`/api/products/${productId}`, 'İlan silinemedi.', { method: 'DELETE' });
}

export function uploadImage(file: File, kind: 'product' | 'avatar' | 'banner'): Promise<UploadedImage> {
  const formData = new FormData();
  formData.append('file', file);
  return getJson(`/api/uploads/${kind}`, 'Görsel yüklenemedi.', { method: 'POST', body: formData });
}

// ─── Alım talepleri ────────────────────────────────────────────────────────────────────────────────

export function getPurchaseRequests(): Promise<PurchaseRequest[]> {
  return getJson('/api/purchase-requests', 'Alım talepleri yüklenemedi.');
}

export function getMyPurchaseRequests(): Promise<PurchaseRequest[]> {
  return getJson('/api/purchase-requests/mine', 'Alım talepleri yüklenemedi.');
}

export function createPurchaseRequest(data: PurchaseRequestCreateData): Promise<PurchaseRequest> {
  return getJson('/api/purchase-requests', 'Alım talebi oluşturulamadı.', { method: 'POST', json: data });
}

export function updatePurchaseRequestStatus(requestId: number, isActive: boolean): Promise<PurchaseRequest> {
  return getJson(`/api/purchase-requests/${requestId}/status`, 'Alım talebi güncellenemedi.', {
    method: 'PATCH', json: { is_active: isActive },
  });
}

// ─── Profiller ─────────────────────────────────────────────────────────────────────────────────────
// Yol parametresindeki userId yalnızca kaynağı adreslemek içindir; yetkiyi SUNUCU oturumdan doğrular
// (başkasının userId'siyle yapılan istek 403 döner).

export function getUserProfile(userId: number): Promise<UserProfile> {
  return getJson(`/profiles/${userId}`, 'Profil bilgileri alınamadı.');
}

export function updateUserProfile(userId: number, profileData: UserProfileUpdateData): Promise<UserProfile> {
  return getJson(`/profiles/${userId}`, 'Profil bilgileri kaydedilemedi.', { method: 'PATCH', json: profileData });
}

export function getProfileRating(profileId: number): Promise<StoreRatingSummary> {
  return getJson(`/profiles/${profileId}/ratings`, 'Profil puanları yüklenemedi.');
}

export function submitProfileRating(profileId: number, rating: number): Promise<StoreRatingSummary> {
  return getJson(`/profiles/${profileId}/ratings`, 'Profil puanlanamadı.', { method: 'POST', json: { rating } });
}

export function getProfileFollowStatus(profileId: number): Promise<ProfileFollowStatus> {
  return getJson(`/profiles/${profileId}/follow`, 'Takip bilgileri alınamadı.');
}

export function followProfile(profileId: number): Promise<ProfileFollowStatus> {
  return getJson(`/profiles/${profileId}/follow`, 'Profil takip edilemedi.', { method: 'POST' });
}

export function unfollowProfile(profileId: number): Promise<ProfileFollowStatus> {
  return getJson(`/profiles/${profileId}/follow`, 'Profil takibi bırakılamadı.', { method: 'DELETE' });
}

export function getFollowedProfiles(userId: number): Promise<UserProfile[]> {
  return getJson(`/profiles/${userId}/following`, 'Takip edilen profiller yüklenemedi.');
}

export async function getFavoriteProductIds(userId: number): Promise<number[]> {
  const result = await getJson<{ product_ids: number[] }>(`/profiles/${userId}/favorites`, 'Favoriler yüklenemedi.');
  return result.product_ids;
}

export function addFavoriteProducts(userId: number, productIds: number[]): Promise<FavoriteProductsUpdate> {
  return getJson(`/profiles/${userId}/favorites`, 'Favoriler kaydedilemedi.', {
    method: 'POST', json: { product_ids: productIds },
  });
}

export function removeFavoriteProduct(userId: number, productId: number): Promise<void> {
  return send(`/profiles/${userId}/favorites/${productId}`, 'Favori kaldırılamadı.', { method: 'DELETE' });
}

// ─── Mesajlaşma ────────────────────────────────────────────────────────────────────────────────────

export function getConversations(): Promise<Conversation[]> {
  return getJson('/api/conversations', 'Mesaj kutusu yüklenemedi.');
}

export function startConversation(data: ConversationCreateData): Promise<Conversation> {
  return getJson('/api/conversations', 'Konuşma başlatılamadı.', { method: 'POST', json: data });
}

export function getMessages(conversationId: number): Promise<Message[]> {
  return getJson(`/api/conversations/${conversationId}/messages`, 'Mesajlar yüklenemedi.');
}

export function sendMessage(data: MessageCreateData): Promise<Message> {
  return getJson('/api/messages', 'Mesaj gönderilemedi.', { method: 'POST', json: data });
}

// ─── Teklifler ─────────────────────────────────────────────────────────────────────────────────────

export function getBids(productId: number): Promise<Bid[]> {
  return getJson(`/api/bids/${productId}`, 'Teklifler yüklenemedi.');
}

export function createBid(bidData: BidCreateData): Promise<{ message: string; bid_id: number; amount: number }> {
  return getJson('/api/bids', 'Teklif verilemedi.', { method: 'POST', json: bidData });
}

export function acceptBid(bidId: number): Promise<AcceptBidResponse> {
  return getJson(`/api/bids/${bidId}/accept`, 'Teklif kabul edilemedi.', { method: 'POST' });
}

// ─── Yönetim (yalnızca admin rolü; sunucu her istekte doğrular) ────────────────────────────────────

export function getAdminUsers(): Promise<AdminUser[]> {
  return getJson('/api/admin/users', 'Kullanıcı verileri yüklenemedi.');
}

export function updateAdminUser(userId: number, isActive: boolean): Promise<AdminUser> {
  return getJson(`/api/admin/users/${userId}`, 'Kullanıcı durumu güncellenemedi.', {
    method: 'PATCH', json: { is_active: isActive },
  });
}

export function getAdminReports(): Promise<AdminReport[]> {
  return getJson('/api/admin/reports', 'Rapor verileri yüklenemedi.');
}

export function updateAdminReport(reportId: number, status: AdminReport['status']): Promise<AdminReport> {
  return getJson(`/api/admin/reports/${reportId}`, 'Rapor durumu güncellenemedi.', {
    method: 'PATCH', json: { status },
  });
}

export function getAdminProducts(): Promise<Product[]> {
  return getJson('/api/admin/products', 'İlanlar yüklenemedi.');
}

export function updateAdminProduct(productId: number, isActive: boolean): Promise<Product> {
  return getJson(`/api/admin/products/${productId}`, 'İlan moderasyonu tamamlanamadı.', {
    method: 'PATCH', json: { is_active: isActive },
  });
}
