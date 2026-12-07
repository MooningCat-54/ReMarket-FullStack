import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import './Dashboard.css';

import { DashWidgets } from '../../components/Dashboard/DashWidgets';
import type { DashboardView } from '../../components/Dashboard/dashboardTypes';
import { MainFeed } from '../../components/Dashboard/MainFeed';
import { Sidebar } from '../../components/Dashboard/Sidebar';
import {
  deleteProduct,
  getFollowedProfiles,
  getMyProducts,
  getProducts,
  getMyPurchaseRequests,
  removeFavoriteProduct,
  updateProduct,
  updatePurchaseRequestStatus,
  type Product,
  type PurchaseRequest,
  type UserProfile,
} from '../../services/api';
import { getUserFavoriteProductIds } from '../../utils/favorites';

export const Dashboard: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedView = searchParams.get('view');
  const activeView: DashboardView = requestedView === 'favorites' || requestedView === 'following'
    ? requestedView
    : 'listings';
  const [products, setProducts] = useState<Product[]>([]);
  const [purchaseRequests, setPurchaseRequests] = useState<PurchaseRequest[]>([]);
  const [followedProfiles, setFollowedProfiles] = useState<UserProfile[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [favoritesLoading, setFavoritesLoading] = useState(true);
  const [favoritesError, setFavoritesError] = useState<string | null>(null);
  const [followingLoading, setFollowingLoading] = useState(true);
  const [followingError, setFollowingError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [managementError, setManagementError] = useState<string | null>(null);
  const [pendingProductId, setPendingProductId] = useState<number | null>(null);
  const [pendingRequestId, setPendingRequestId] = useState<number | null>(null);
  const [pendingFavoriteId, setPendingFavoriteId] = useState<number | null>(null);

  const { user } = useAuth();
  const storedUserId = user?.id ?? 0; // yalnızca sunucu doğrulamalı oturumdan
  const [myProducts, setMyProducts] = useState<Product[]>([]);

  const handleViewChange = (view: DashboardView) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set('view', view);
      return next;
    });
  };

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        // Herkese açık aktif ilanlar + oturum sahibinin TÜM ilanları (pasif/satılmış dahil)
        const [publicProducts, ownProducts] = await Promise.all([getProducts(), getMyProducts()]);
        setProducts(publicProducts);
        setMyProducts(ownProducts);
      } catch (fetchError) {
        console.error('Dashboard verileri çekilirken hata oluştu:', fetchError);
        setError(fetchError instanceof Error ? fetchError.message : 'Dashboard verileri yüklenemedi.');
      } finally {
        setLoading(false);
      }
    };

    void fetchDashboardData();
  }, []);

  useEffect(() => {
    const fetchPurchaseRequests = async () => {
      if (!Number.isInteger(storedUserId) || storedUserId < 1) {
        setRequestsLoading(false);
        return;
      }
      try {
        setPurchaseRequests(await getMyPurchaseRequests());
      } catch (fetchError) {
        setRequestsError(fetchError instanceof Error ? fetchError.message : 'Alım talepleri yüklenemedi.');
      } finally {
        setRequestsLoading(false);
      }
    };

    void fetchPurchaseRequests();
  }, [storedUserId]);

  useEffect(() => {
    const fetchFollowedProfiles = async () => {
      if (!Number.isInteger(storedUserId) || storedUserId < 1) {
        setFollowingLoading(false);
        return;
      }
      setFollowingLoading(true);
      setFollowingError(null);
      try {
        setFollowedProfiles(await getFollowedProfiles(storedUserId));
      } catch (fetchError) {
        setFollowingError(fetchError instanceof Error
          ? fetchError.message
          : 'Takip edilen profiller yüklenemedi.');
      } finally {
        setFollowingLoading(false);
      }
    };

    void fetchFollowedProfiles();
  }, [storedUserId]);

  useEffect(() => {
    let cancelled = false;
    const fetchFavorites = async () => {
      if (!Number.isInteger(storedUserId) || storedUserId < 1) {
        setFavoritesLoading(false);
        return;
      }
      setFavoritesLoading(true);
      setFavoritesError(null);
      try {
        const ids = await getUserFavoriteProductIds(storedUserId);
        if (!cancelled) setFavoriteIds(ids);
      } catch (fetchError) {
        console.error('Favoriler yüklenirken hata oluştu:', fetchError);
        if (!cancelled) {
          setFavoritesError(fetchError instanceof Error ? fetchError.message : 'Favoriler yüklenemedi.');
        }
      } finally {
        if (!cancelled) setFavoritesLoading(false);
      }
    };

    void fetchFavorites();
    return () => { cancelled = true; };
  }, [storedUserId]);

  const handleToggleActive = async (product: Product) => {
    setManagementError(null);
    setPendingProductId(product.id);
    try {
      const updatedProduct = await updateProduct(product.id, { is_active: !product.is_active });
      setMyProducts((current) => current.map((item) => item.id === updatedProduct.id ? updatedProduct : item));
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
      setMyProducts((current) => current.filter((item) => item.id !== product.id));
      setProducts((current) => current.filter((item) => item.id !== product.id));
    } catch (actionError) {
      setManagementError(actionError instanceof Error ? actionError.message : 'İlan silinemedi.');
    } finally {
      setPendingProductId(null);
    }
  };

  const handleTogglePurchaseRequest = async (request: PurchaseRequest) => {
    setManagementError(null);
    setPendingRequestId(request.id);
    try {
      const updatedRequest = await updatePurchaseRequestStatus(request.id, !request.is_active);
      setPurchaseRequests((current) => current.map((item) => item.id === updatedRequest.id ? updatedRequest : item));
    } catch (actionError) {
      setManagementError(actionError instanceof Error ? actionError.message : 'Talep durumu güncellenemedi.');
    } finally {
      setPendingRequestId(null);
    }
  };

  const handleRemoveFavorite = async (productId: number) => {
    setFavoritesError(null);
    setPendingFavoriteId(productId);
    try {
      await removeFavoriteProduct(storedUserId, productId);
      setFavoriteIds((current) => current.filter((id) => id !== productId));
    } catch (actionError) {
      setFavoritesError(actionError instanceof Error ? actionError.message : 'Favori kaldırılamadı.');
    } finally {
      setPendingFavoriteId(null);
    }
  };

  const userProducts = myProducts;
  const favoriteProducts = products.filter((product) => favoriteIds.includes(product.id));

  return (
    <div className="dashboard-layout">
      <Sidebar
        activeView={activeView}
        onViewChange={handleViewChange}
        listingCount={userProducts.length}
        favoriteCount={favoriteProducts.length}
        followingCount={followedProfiles.length}
      />

      <div className="dash-main-wrapper">
        <div className="dash-content-grid">
          <MainFeed
            activeView={activeView}
            onViewChange={handleViewChange}
            userProducts={userProducts}
            purchaseRequests={purchaseRequests}
            favoriteProducts={favoriteProducts}
            favoritesLoading={favoritesLoading}
            favoritesError={favoritesError}
            pendingFavoriteId={pendingFavoriteId}
            onRemoveFavorite={handleRemoveFavorite}
            followedProfiles={followedProfiles}
            loading={loading}
            requestsLoading={requestsLoading}
            requestsError={requestsError}
            followingLoading={followingLoading}
            followingError={followingError}
            error={error}
            managementError={managementError}
            pendingProductId={pendingProductId}
            pendingRequestId={pendingRequestId}
            onToggleActive={handleToggleActive}
            onDelete={handleDelete}
            onTogglePurchaseRequest={handleTogglePurchaseRequest}
          />
          <DashWidgets
            products={products.filter((product) => product.user_id !== storedUserId && product.is_active)}
            loading={loading}
            error={error}
          />
        </div>
      </div>
    </div>
  );
};