import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import {
  followProfile,
  getProfileFollowStatus,
  unfollowProfile,
  type ProfileFollowStatus,
} from '../../services/api';

interface Props {
  profileId: number;
  buttonClassName: string;
  followingClassName: string;
  errorClassName: string;
  countClassName?: string;
}

export const ProfileFollowButton: React.FC<Props> = ({
  profileId,
  buttonClassName,
  followingClassName,
  errorClassName,
  countClassName,
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const followerId = user?.id;
  const [result, setResult] = useState<{
    profileId: number;
    followerId: number;
    status: ProfileFollowStatus;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!followerId || followerId === profileId) return;
    let active = true;
    getProfileFollowStatus(profileId)
      .then((status) => {
        if (active) setResult({ profileId, followerId, status });
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Takip bilgileri alınamadı.');
        }
      });
    return () => {
      active = false;
    };
  }, [followerId, profileId]);

  const status = result?.profileId === profileId && result.followerId === followerId
    ? result.status
    : null;

  const handleClick = async () => {
    if (!followerId) {
      navigate('/auth');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const updatedStatus = status?.following
        ? await unfollowProfile(profileId)
        : await followProfile(profileId);
      setResult({ profileId, followerId, status: updatedStatus });
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Takip durumu güncellenemedi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        className={`${buttonClassName}${status?.following ? ` ${followingClassName}` : ''}`}
        type="button"
        onClick={handleClick}
        disabled={loading}
      >
        {loading ? 'Güncelleniyor...' : status?.following ? 'Takip ediliyor' : 'Takip et'}
        {status && <span className={countClassName}>{status.followers_count}</span>}
      </button>
      {error && <p className={errorClassName} role="alert">{error}</p>}
    </>
  );
};
