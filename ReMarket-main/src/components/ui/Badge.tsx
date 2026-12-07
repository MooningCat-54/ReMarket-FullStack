import React from 'react';
import './Badge.css';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  dot?: boolean; 
}

export const Badge: React.FC<BadgeProps> = ({ children, variant = 'neutral', dot = false }) => {
  
  // Global CSS'teki .tag ve modifier sınıfları
  const getVariantClass = () => {
    switch(variant) {
      case 'info': return 'tag tag--blue';
      case 'neutral': return 'tag badge-outline';
      case 'success': return 'tag'; 
      case 'warning': return 'tag';
      case 'danger': return 'tag';
      default: return 'tag';
    }
  };

  return (
    <span className={`ui-badge ${getVariantClass()}`}>
      {dot && (
        <span className="ui-badge__dot" aria-hidden="true"></span>
      )}
      {children}
    </span>
  );
};