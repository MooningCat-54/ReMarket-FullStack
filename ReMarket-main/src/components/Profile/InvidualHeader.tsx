import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import type { UserProfile } from "../../services/api";
import { Avatar } from "../ui/Avatar";
import { Badge } from "../ui/Badge";
import { ProfileFollowButton } from "./ProfileFollowButton";
import { useProfileRating } from "./useProfileRating";

interface IndividualHeaderProps {
    profile: UserProfile;
    onRatingSummaryChange: Parameters<typeof useProfileRating>[2];
}

export const InvidualHeader: React.FC<IndividualHeaderProps> = ({ profile, onRatingSummaryChange }) => {
    const { user } = useAuth();
    const userId = user?.id;
    const isOwnProfile = userId === profile.id;
    const {
        summary: rating,
        loading: ratingLoading,
        error: ratingError,
        selectedRating,
        setSelectedRating,
        saving: ratingSaving,
        success: ratingSuccess,
        submitRating,
    } = useProfileRating(profile.id, userId, onRatingSummaryChange);

    return (
        <header className="individual-profile">
            <div className="individual-profile__avatar-frame">
                <Avatar
                    src={profile.avatar_url || undefined}
                    alt={profile.full_name}
                    size="lg"
                    fallback={profile.full_name ? profile.full_name.slice(0, 2).toUpperCase() : 'RM'}
                />
                <span className="individual-profile__avatar-decoration" aria-hidden="true"></span>
            </div>

            <div className="individual-profile__identity">
                <h1 className="individual-profile__name">{profile.full_name}</h1>
                <p className="individual-profile__handle">@{profile.username}</p>
                <p className="individual-profile__bio">
                    {profile.bio || 'ReMarket topluluğunda alım satım yapmaya hazır.'}
                </p>
                <div className="individual-profile__badges">
                    <Badge variant="neutral">Bireysel üye</Badge>
                </div>
                <div className="individual-profile__rating" aria-label="Satıcıyı puanla">
                    {ratingLoading && <span className="individual-profile__rating-message" role="status">Puanlar yükleniyor...</span>}
                    {!isOwnProfile && userId && !ratingLoading && (
                        <div className="individual-profile__rate">
                            <span>{rating?.user_rating ? "Puanını güncelle" : "Satıcıyı puanla"}</span>
                            <div className="individual-profile__rate-controls">
                                <div className="individual-profile__rate-stars" role="group" aria-label="1 ile 5 arasında yıldız seç">
                                    {Array.from({ length: 5 }, (_, index) => {
                                        const value = index + 1;
                                        return (
                                            <button
                                                key={value}
                                                className={value <= selectedRating ? "individual-profile__rate-star individual-profile__rate-star--selected" : "individual-profile__rate-star"}
                                                type="button"
                                                aria-label={`${value} yıldız`}
                                                aria-pressed={selectedRating === value}
                                                disabled={ratingSaving}
                                                onClick={() => setSelectedRating(value)}
                                            >
                                                ★
                                            </button>
                                        );
                                    })}
                                </div>
                                <button
                                    className="individual-profile__rate-submit"
                                    type="button"
                                    disabled={ratingSaving || selectedRating < 1}
                                    onClick={() => void submitRating()}
                                >
                                    {ratingSaving ? "Kaydediliyor..." : "Gönder"}
                                </button>
                            </div>
                        </div>
                    )}
                    {!isOwnProfile && !userId && (
                        <Link className="individual-profile__rating-login" to="/auth">Giriş yapıp puan ver</Link>
                    )}
                    {ratingError && <span className="individual-profile__rating-message individual-profile__rating-message--error" role="alert">{ratingError}</span>}
                    {ratingSuccess && <span className="individual-profile__rating-message individual-profile__rating-message--success" role="status">{ratingSuccess}</span>}
                </div>
            </div>

            {!isOwnProfile && (
                <div className="individual-profile__actions">
                    <Link className="individual-profile__action individual-profile__action--primary" to={`/messages?recipient=${profile.id}`}>
                        Mesaj gönder
                    </Link>
                    <ProfileFollowButton
                        profileId={profile.id}
                        buttonClassName="individual-profile__action"
                        followingClassName="individual-profile__action--following"
                        errorClassName="individual-profile__follow-error"
                        countClassName="individual-profile__follower-count"
                    />
                </div>
            )}
        </header>
    );
};
