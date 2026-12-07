import { useEffect, useState } from 'react';
import { getUserProfile, type UserProfile } from '../../services/api';

const PROFILE_CACHE_TTL = 60_000;
const profileCache = new Map<number, { profile: UserProfile; expiresAt: number }>();
const profileRequests = new Map<number, Promise<UserProfile>>();

/** Oturum değişince (giriş/çıkış) önbelleği temizler: bir kullanıcının özel profil verisi diğerine kalmasın. */
export function clearProfileCache(): void {
  profileCache.clear();
  profileRequests.clear();
}

function fetchPublicProfile(userId: number): Promise<UserProfile> {
  const cached = profileCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) {
    return Promise.resolve(cached.profile);
  }

  const existingRequest = profileRequests.get(userId);
  if (existingRequest) return existingRequest;

  const request = getUserProfile(userId)
    .then((profile) => {
      profileCache.set(userId, { profile, expiresAt: Date.now() + PROFILE_CACHE_TTL });
      return profile;
    })
    .finally(() => profileRequests.delete(userId));

  profileRequests.set(userId, request);
  return request;
}

export function usePublicProfile(userId: number | null) {
  const [result, setResult] = useState<{
    userId: number;
    profile: UserProfile | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    let active = true;

    if (!userId || !Number.isInteger(userId) || userId < 1) {
      return () => {
        active = false;
      };
    }

    void fetchPublicProfile(userId)
      .then((publicProfile) => {
        if (active) setResult({ userId, profile: publicProfile, error: null });
      })
      .catch((profileError: unknown) => {
        if (!active) return;
        console.error('Kullanıcı profili yüklenemedi:', profileError);
        setResult({
          userId,
          profile: null,
          error: profileError instanceof Error ? profileError.message : 'Kullanıcı profili yüklenemedi.',
        });
      });

    return () => {
      active = false;
    };
  }, [userId]);

  const currentResult = result?.userId === userId ? result : null;
  return {
    profile: currentResult?.profile || null,
    error: currentResult?.error || null,
  };
}
