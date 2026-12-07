import React from 'react';
import { Link } from 'react-router-dom';
import { usePublicProfile } from './usePublicProfile';

interface ProfileLinkProps {
  userId: number;
  className?: string;
}

export const ProfileLink: React.FC<ProfileLinkProps> = ({ userId, className }) => {
  const { profile, error } = usePublicProfile(userId);
  const name = profile?.full_name?.trim() || profile?.username?.trim();

  return (
    <Link
      className={className}
      to={`/profile/${userId}`}
      title={error || undefined}
    >
      {name || (error ? 'Profil yüklenemedi' : 'Profil yükleniyor…')}
    </Link>
  );
};
