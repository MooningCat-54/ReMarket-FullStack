CREATE TABLE profiles (
    id INTEGER NOT NULL, 
    username VARCHAR NOT NULL, 
    full_name VARCHAR NOT NULL, 
    email VARCHAR NOT NULL, 
    password VARCHAR NOT NULL, 
    role VARCHAR DEFAULT 'user' NOT NULL, 
    token_version INTEGER DEFAULT '0' NOT NULL, 
    phone VARCHAR, 
    avatar_url VARCHAR, 
    banner_url VARCHAR, 
    bio VARCHAR, 
    store_address VARCHAR, 
    is_corporate BOOLEAN, 
    is_active BOOLEAN NOT NULL, 
    created_at DATETIME, 
    PRIMARY KEY (id)
);
CREATE UNIQUE INDEX ix_profiles_username ON profiles (username);
CREATE INDEX ix_profiles_id ON profiles (id);
CREATE UNIQUE INDEX ix_profiles_email ON profiles (email);
CREATE TABLE product_models (
    id INTEGER NOT NULL, 
    brand VARCHAR NOT NULL, 
    name VARCHAR NOT NULL, 
    variant VARCHAR, 
    mpn VARCHAR, 
    gtin VARCHAR, 
    normalized_name VARCHAR, 
    aliases VARCHAR, 
    verified BOOLEAN NOT NULL, 
    category VARCHAR NOT NULL, 
    specifications VARCHAR, 
    image_url VARCHAR, 
    PRIMARY KEY (id)
);
CREATE INDEX ix_product_models_id ON product_models (id);
CREATE INDEX ix_product_models_category ON product_models (category);
CREATE TABLE refresh_tokens (
    id INTEGER NOT NULL, 
    user_id INTEGER NOT NULL, 
    token_hash VARCHAR(64) NOT NULL, 
    family_id VARCHAR(32) NOT NULL, 
    family_created_at DATETIME NOT NULL, 
    created_at DATETIME NOT NULL, 
    expires_at DATETIME NOT NULL, 
    revoked_at DATETIME, 
    rotated_at DATETIME, 
    user_agent VARCHAR(255), 
    ip_address VARCHAR(64), 
    PRIMARY KEY (id), 
    FOREIGN KEY(user_id) REFERENCES profiles (id) ON DELETE CASCADE
);
CREATE INDEX ix_refresh_tokens_user_id ON refresh_tokens (user_id);
CREATE INDEX ix_refresh_tokens_family ON refresh_tokens (family_id);
CREATE INDEX ix_refresh_tokens_id ON refresh_tokens (id);
CREATE UNIQUE INDEX ix_refresh_tokens_token_hash ON refresh_tokens (token_hash);
CREATE TABLE registration_consents (
    id INTEGER NOT NULL, 
    user_id INTEGER NOT NULL, 
    consent_type VARCHAR NOT NULL, 
    document_version VARCHAR NOT NULL, 
    accepted_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(user_id) REFERENCES profiles (id) ON DELETE CASCADE
);
CREATE INDEX ix_registration_consents_id ON registration_consents (id);
CREATE INDEX ix_registration_consents_user_id ON registration_consents (user_id);
CREATE TABLE products (
    id INTEGER NOT NULL, 
    user_id INTEGER NOT NULL, 
    title VARCHAR NOT NULL, 
    content VARCHAR NOT NULL, 
    category VARCHAR NOT NULL, 
    start_price FLOAT NOT NULL, 
    condition VARCHAR, 
    stock_count INTEGER, 
    photo_url VARCHAR, 
    original_model_id INTEGER, 
    is_active BOOLEAN, 
    admin_blocked BOOLEAN DEFAULT '0' NOT NULL, 
    start_date DATETIME, 
    end_date DATETIME, 
    PRIMARY KEY (id), 
    FOREIGN KEY(user_id) REFERENCES profiles (id) ON DELETE CASCADE, 
    FOREIGN KEY(original_model_id) REFERENCES product_models (id) ON DELETE SET NULL
);
CREATE INDEX ix_products_id ON products (id);
CREATE INDEX ix_products_category ON products (category);
CREATE INDEX ix_products_title ON products (title);
CREATE TABLE purchase_requests (
    id INTEGER NOT NULL, 
    user_id INTEGER NOT NULL, 
    title VARCHAR NOT NULL, 
    content VARCHAR NOT NULL, 
    category VARCHAR NOT NULL, 
    quantity INTEGER NOT NULL, 
    max_budget FLOAT, 
    condition_preference VARCHAR NOT NULL, 
    delivery_location VARCHAR, 
    required_by DATE, 
    invoice_required BOOLEAN NOT NULL, 
    is_active BOOLEAN NOT NULL, 
    start_date DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(user_id) REFERENCES profiles (id) ON DELETE CASCADE
);
CREATE INDEX ix_purchase_requests_title ON purchase_requests (title);
CREATE INDEX ix_purchase_requests_category ON purchase_requests (category);
CREATE INDEX ix_purchase_requests_id ON purchase_requests (id);
CREATE TABLE reports (
    id INTEGER NOT NULL, 
    reporter_id INTEGER NOT NULL, 
    target_type VARCHAR NOT NULL, 
    target_id INTEGER NOT NULL, 
    reason VARCHAR NOT NULL, 
    status VARCHAR NOT NULL, 
    created_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(reporter_id) REFERENCES profiles (id) ON DELETE CASCADE
);
CREATE INDEX ix_reports_id ON reports (id);
CREATE TABLE store_ratings (
    id INTEGER NOT NULL, 
    store_id INTEGER NOT NULL, 
    rater_id INTEGER NOT NULL, 
    rating INTEGER NOT NULL, 
    created_at DATETIME NOT NULL, 
    updated_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    CONSTRAINT uq_store_rating_rater UNIQUE (store_id, rater_id), 
    FOREIGN KEY(store_id) REFERENCES profiles (id) ON DELETE CASCADE, 
    FOREIGN KEY(rater_id) REFERENCES profiles (id) ON DELETE CASCADE
);
CREATE INDEX ix_store_ratings_id ON store_ratings (id);
CREATE TABLE profile_follows (
    id INTEGER NOT NULL, 
    followed_id INTEGER NOT NULL, 
    follower_id INTEGER NOT NULL, 
    created_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    CONSTRAINT uq_profile_follow_pair UNIQUE (followed_id, follower_id), 
    FOREIGN KEY(followed_id) REFERENCES profiles (id) ON DELETE CASCADE, 
    FOREIGN KEY(follower_id) REFERENCES profiles (id) ON DELETE CASCADE
);
CREATE INDEX ix_profile_follows_id ON profile_follows (id);
CREATE TABLE price_history (
    id INTEGER NOT NULL, 
    original_model_id INTEGER NOT NULL, 
    product_id INTEGER, 
    sale_price FLOAT NOT NULL, 
    condition VARCHAR, 
    sold_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(original_model_id) REFERENCES product_models (id) ON DELETE CASCADE, 
    FOREIGN KEY(product_id) REFERENCES products (id) ON DELETE SET NULL
);
CREATE INDEX ix_price_history_id ON price_history (id);
CREATE TABLE bids (
    id INTEGER NOT NULL, 
    product_id INTEGER NOT NULL, 
    user_id INTEGER NOT NULL, 
    amount FLOAT NOT NULL, 
    message VARCHAR, 
    created_at DATETIME, 
    status VARCHAR NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(product_id) REFERENCES products (id) ON DELETE CASCADE, 
    FOREIGN KEY(user_id) REFERENCES profiles (id) ON DELETE CASCADE
);
CREATE INDEX ix_bids_id ON bids (id);
CREATE TABLE conversations (
    id INTEGER NOT NULL, 
    user_id INTEGER NOT NULL, 
    recipient_id INTEGER NOT NULL, 
    product_id INTEGER, 
    request_id INTEGER, 
    created_at DATETIME NOT NULL, 
    updated_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(user_id) REFERENCES profiles (id) ON DELETE CASCADE, 
    FOREIGN KEY(recipient_id) REFERENCES profiles (id) ON DELETE CASCADE, 
    FOREIGN KEY(product_id) REFERENCES products (id) ON DELETE SET NULL, 
    FOREIGN KEY(request_id) REFERENCES purchase_requests (id) ON DELETE SET NULL
);
CREATE INDEX ix_conversations_id ON conversations (id);
CREATE TABLE product_favorites (
    id INTEGER NOT NULL, 
    user_id INTEGER NOT NULL, 
    product_id INTEGER NOT NULL, 
    created_at DATETIME NOT NULL, 
    PRIMARY KEY (id), 
    CONSTRAINT uq_product_favorite_user_product UNIQUE (user_id, product_id), 
    FOREIGN KEY(user_id) REFERENCES profiles (id) ON DELETE CASCADE, 
    FOREIGN KEY(product_id) REFERENCES products (id) ON DELETE CASCADE
);
CREATE INDEX ix_product_favorites_id ON product_favorites (id);
CREATE TABLE messages (
    id INTEGER NOT NULL, 
    conversation_id INTEGER, 
    sender_id INTEGER NOT NULL, 
    receiver_id INTEGER NOT NULL, 
    content VARCHAR NOT NULL, 
    created_at DATETIME, 
    PRIMARY KEY (id), 
    FOREIGN KEY(conversation_id) REFERENCES conversations (id) ON DELETE CASCADE, 
    FOREIGN KEY(sender_id) REFERENCES profiles (id) ON DELETE CASCADE, 
    FOREIGN KEY(receiver_id) REFERENCES profiles (id) ON DELETE CASCADE
);
CREATE INDEX ix_messages_id ON messages (id);