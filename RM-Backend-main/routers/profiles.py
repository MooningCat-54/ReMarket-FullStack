from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import Field, field_validator, model_validator
from sqlalchemy import func
from sqlalchemy.orm import Session

from database import get_db
from deps import ensure_self, get_current_user, get_optional_user, is_admin
from media import normalize_media_input, public_media_url
from models import Product, ProductFavorite, Profile, ProfileFollow, StoreRating
from rate_limit import user_rate_limit
from schemas import Address, Bio, DisplayName, PositiveId, StrictModel, validate_phone

router = APIRouter(prefix="/profiles", tags=["profiles"])

rating_limit = user_rate_limit(30, 60 * 60, "rating")
follow_limit = user_rate_limit(60, 60 * 60, "follow")


class ProfileUpdate(StrictModel):
    username: DisplayName | None = None
    full_name: DisplayName | None = None
    phone: str | None = Field(default=None, max_length=25)
    bio: Bio | None = None
    avatar_url: str | None = Field(default=None, max_length=300)
    banner_url: str | None = Field(default=None, max_length=300)
    store_address: Address | None = None

    @field_validator("phone")
    @classmethod
    def _phone(cls, value):
        return validate_phone(value)

    @model_validator(mode="after")
    def _required_not_null(self):
        for field in ("username", "full_name"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError("Kullanıcı adı ve tam ad boş bırakılamaz.")
        return self


class StoreRatingCreate(StrictModel):
    rating: int = Field(ge=1, le=5)


class ProductFavoritesUpdate(StrictModel):
    product_ids: list[PositiveId] = Field(max_length=500)


def public_profile_response(profile: Profile) -> dict:
    """Herkese açık alanlar. E-posta, telefon, rol gibi özel veriler BURADA YOKTUR."""
    return {
        "id": profile.id,
        "username": profile.username,
        "full_name": profile.full_name,
        "avatar_url": public_media_url(profile.avatar_url),
        "banner_url": public_media_url(profile.banner_url),
        "bio": profile.bio,
        "store_address": profile.store_address if profile.is_corporate else None,
        "is_corporate": bool(profile.is_corporate),
        "created_at": profile.created_at.isoformat() if profile.created_at else None,
    }


def own_profile_response(profile: Profile) -> dict:
    return {
        **public_profile_response(profile),
        "email": profile.email,
        "phone": profile.phone,
        "role": profile.role,
    }


def _visible_profile(user_id: int, db: Session) -> Profile:
    profile = db.query(Profile).filter(Profile.id == user_id, Profile.is_active.is_(True)).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Kullanıcı profili bulunamadı.")
    return profile


@router.get("/{user_id}")
def get_user_profile(
    user_id: int,
    viewer: Profile | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    profile = db.query(Profile).filter(Profile.id == user_id).first()
    own_or_admin = viewer is not None and (viewer.id == user_id or is_admin(viewer))
    if not profile or (not profile.is_active and not own_or_admin):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Kullanıcı profili bulunamadı.")
    return own_profile_response(profile) if own_or_admin else public_profile_response(profile)


@router.patch("/{user_id}")
def update_user_profile(
    user_id: int,
    profile_data: ProfileUpdate,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_self(user, user_id)

    updates = profile_data.model_dump(exclude_unset=True)
    if "store_address" in updates and not user.is_corporate:
        raise HTTPException(status_code=422, detail="Mağaza adresi yalnızca kurumsal hesaplarda kullanılabilir.")
    if "banner_url" in updates and not user.is_corporate:
        raise HTTPException(status_code=422, detail="Kapak görseli yalnızca kurumsal hesaplarda kullanılabilir.")

    for field, kind in (("avatar_url", "avatar"), ("banner_url", "banner")):
        if field in updates:
            try:
                updates[field] = normalize_media_input(updates[field], kind)
            except ValueError as error:
                raise HTTPException(status_code=422, detail=str(error))

    username = updates.get("username")
    if username and db.query(Profile.id).filter(
        func.lower(Profile.username) == username.lower(),
        Profile.id != user_id,
    ).first():
        raise HTTPException(status_code=409, detail="Kullanıcı adı zaten kullanımda.")

    for field, value in updates.items():
        setattr(user, field, value)

    db.commit()
    db.refresh(user)
    return own_profile_response(user)


def profile_rating_summary(profile_id: int, db: Session, rater_id: int | None = None) -> dict:
    average, count = db.query(
        func.avg(StoreRating.rating),
        func.count(StoreRating.id),
    ).filter(StoreRating.store_id == profile_id).one()
    existing_rating = None
    if rater_id is not None:
        existing_rating = db.query(StoreRating.rating).filter(
            StoreRating.store_id == profile_id,
            StoreRating.rater_id == rater_id,
        ).scalar()

    return {
        "average": round(float(average), 1) if average is not None else 0,
        "count": count,
        "user_rating": existing_rating,
    }


@router.get("/{user_id}/ratings")
def get_profile_ratings(
    user_id: int,
    viewer: Profile | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    _visible_profile(user_id, db)
    # user_rating artık ?rater_id= ile değil, oturumdan belirlenir (başkasının puanı sorgulanamaz)
    return profile_rating_summary(user_id, db, viewer.id if viewer else None)


@router.post("/{user_id}/ratings")
def submit_profile_rating(
    user_id: int,
    rating_data: StoreRatingCreate,
    rater: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = _visible_profile(user_id, db)
    if rater.id == profile.id:
        raise HTTPException(status_code=422, detail="Kendi profilini puanlayamazsın.")
    rating_limit(rater.id)

    existing_rating = db.query(StoreRating).filter(
        StoreRating.store_id == profile.id,
        StoreRating.rater_id == rater.id,
    ).first()
    if existing_rating:
        existing_rating.rating = rating_data.rating
    else:
        db.add(StoreRating(store_id=profile.id, rater_id=rater.id, rating=rating_data.rating))

    db.commit()
    return profile_rating_summary(profile.id, db, rater.id)


def _followers_count(user_id: int, db: Session) -> int:
    return db.query(func.count(ProfileFollow.id)).filter(ProfileFollow.followed_id == user_id).scalar()


@router.get("/{user_id}/follow")
def get_profile_follow_status(
    user_id: int,
    viewer: Profile | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    _visible_profile(user_id, db)
    is_following = False
    if viewer is not None:
        is_following = db.query(ProfileFollow.id).filter(
            ProfileFollow.followed_id == user_id,
            ProfileFollow.follower_id == viewer.id,
        ).first() is not None
    return {"following": is_following, "followers_count": _followers_count(user_id, db)}


@router.post("/{user_id}/follow", status_code=status.HTTP_201_CREATED)
def follow_profile(
    user_id: int,
    follower: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = _visible_profile(user_id, db)
    if follower.id == profile.id:
        raise HTTPException(status_code=422, detail="Kendi profilini takip edemezsin.")
    follow_limit(follower.id)

    exists = db.query(ProfileFollow.id).filter(
        ProfileFollow.followed_id == user_id,
        ProfileFollow.follower_id == follower.id,
    ).first()
    if not exists:
        db.add(ProfileFollow(followed_id=user_id, follower_id=follower.id))
        db.commit()
    return {"following": True, "followers_count": _followers_count(user_id, db)}


@router.delete("/{user_id}/follow")
def unfollow_profile(
    user_id: int,
    follower: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    follow = db.query(ProfileFollow).filter(
        ProfileFollow.followed_id == user_id,
        ProfileFollow.follower_id == follower.id,
    ).first()
    if follow:
        db.delete(follow)
        db.commit()
    return {"following": False, "followers_count": _followers_count(user_id, db)}


@router.get("/{user_id}/following")
def get_followed_profiles(
    user_id: int,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_self(user, user_id)  # takip listesi özeldir
    followed_profiles = db.query(Profile).join(
        ProfileFollow, ProfileFollow.followed_id == Profile.id,
    ).filter(
        ProfileFollow.follower_id == user_id,
        Profile.is_active.is_(True),
    ).order_by(ProfileFollow.id.desc()).all()
    return [public_profile_response(item) for item in followed_profiles]


def _favorite_ids(user_id: int, db: Session) -> list[int]:
    rows = db.query(ProductFavorite.product_id).join(
        Product, Product.id == ProductFavorite.product_id,
    ).filter(
        ProductFavorite.user_id == user_id,
        Product.is_active.is_(True),
    ).order_by(ProductFavorite.created_at.desc(), ProductFavorite.id.desc()).all()
    return [product_id for (product_id,) in rows]


@router.get("/{user_id}/favorites")
def get_favorite_products(
    user_id: int,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_self(user, user_id)
    return {"product_ids": _favorite_ids(user_id, db)}


@router.post("/{user_id}/favorites")
def add_favorite_products(
    user_id: int,
    favorites_data: ProductFavoritesUpdate,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_self(user, user_id)

    requested_ids = list(dict.fromkeys(favorites_data.product_ids))
    ignored_product_ids: list[int] = []
    if requested_ids:
        existing_products = {
            product_id
            for (product_id,) in db.query(Product.id).filter(
                Product.id.in_(requested_ids), Product.is_active.is_(True),
            ).all()
        }
        ignored_product_ids = [pid for pid in requested_ids if pid not in existing_products]
        existing_favorite_ids = {
            product_id
            for (product_id,) in db.query(ProductFavorite.product_id).filter(
                ProductFavorite.user_id == user_id,
                ProductFavorite.product_id.in_(existing_products),
            ).all()
        } if existing_products else set()

        db.add_all(
            ProductFavorite(user_id=user_id, product_id=product_id)
            for product_id in existing_products - existing_favorite_ids
        )
        db.commit()

    return {"product_ids": _favorite_ids(user_id, db), "ignored_product_ids": ignored_product_ids}


@router.delete("/{user_id}/favorites/{product_id}")
def remove_favorite_product(
    user_id: int,
    product_id: int,
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_self(user, user_id)
    db.query(ProductFavorite).filter(
        ProductFavorite.user_id == user_id,
        ProductFavorite.product_id == product_id,
    ).delete(synchronize_session=False)
    db.commit()
    return {"product_id": product_id, "favorite": False}
