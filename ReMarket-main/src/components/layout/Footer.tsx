import React from "react";
import { Link } from "react-router-dom";
import "./Footer.css";

export const Footer: React.FC = () => (
  <footer className="footer">
    <div className="footer__content">
      <div className="footer__brand">
        <Link className="footer__logo" to="/">ReMarket</Link>
        <p>İkinci el donanım ilanlarını keşfet, teklifleri karşılaştır ve satıcılarla iletişime geç.</p>
      </div>
      <nav className="footer__nav" aria-label="Alt menü">
        <Link to="/marketplace">İlanları keşfet</Link>
        <Link to="/create">İlan oluştur</Link>
        <Link to="/auth">Giriş yap</Link>
      </nav>
    </div>
    <div className="footer__bottom">
      <span>© 2026 ReMarket</span>
      <span>İkinci el elektronik ve küçük ev aletleri pazaryeri</span>
    </div>
  </footer>
);
