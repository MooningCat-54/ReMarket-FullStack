// ProfileListingCard.tsx
import React from "react";
import { Link } from "react-router-dom";
import { getCategoryLabel } from "../../data/categories";
import { parseListingContent } from "../../data/listingContent";
import "./ProfileListingCard.css";

interface ListingItem {
  id: number;
  title: string;
  content: string;
  category: string;
  start_price: number;
  start_date?: string;
  photo_url?: string | null;
}

interface ProfileListingCardProps {
  listing: ListingItem;
}

export const ProfileListingCard: React.FC<ProfileListingCardProps> = ({ listing }) => {
    const categoryClass = listing.category ? `label-${listing.category.toLowerCase()}` : 'label-default';
    const listingContent = parseListingContent(listing.content);

    return (
        <article className="profile-listing-card">
            {listing.photo_url && (
              <img
                className="profile-listing-card__image"
                src={listing.photo_url}
                alt={listing.title}
              />
            )}
            <div className="card-top-accent"></div>
            <div className="listing-header">
                <span className={`label-badge ${categoryClass}`}>
                    {getCategoryLabel(listing.category)}
                </span>
                <span className="time-posted">Aktif İlan</span>
            </div>
            
            <h4>{listing.title}</h4>
            
            <p className="listing-desc">
                {listingContent.description}
            </p>
            
            <div className="listing-footer">
                <div className="price">
                    {listing.start_price ? listing.start_price.toLocaleString('tr-TR') : '0'} ₺
                </div>
                <Link to={`/product/${listing.id}`} className="btn-xs btn-outline listing-footer__link">
                    İncele
                </Link>
            </div>
        </article>
    );
};