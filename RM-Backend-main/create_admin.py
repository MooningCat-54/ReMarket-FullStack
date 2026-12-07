"""Mevcut bir kullanıcıyı yönetici (admin) yapar. İlk admin için tek güvenli yoldur.

Kullanım:  python create_admin.py kullanici@ornek.com
           python create_admin.py kullanici@ornek.com --revoke   (adminlikten çıkarır)

Admin rolü API üzerinden ASLA atanamaz; yalnızca sunucuya erişimi olan kişi bu betikle atayabilir.
"""
import argparse
import sys

from sqlalchemy import func

import models
import security
from database import SessionLocal
from startup import run_startup_tasks


def main() -> int:
    parser = argparse.ArgumentParser(description="Kullanıcıya admin rolü ver/al")
    parser.add_argument("email")
    parser.add_argument("--revoke", action="store_true")
    args = parser.parse_args()

    run_startup_tasks()
    with SessionLocal() as db:
        user = db.query(models.Profile).filter(func.lower(models.Profile.email) == args.email.lower()).first()
        if not user:
            print(f"Kullanıcı bulunamadı: {args.email}", file=sys.stderr)
            return 1
        user.role = "user" if args.revoke else "admin"
        security.revoke_all_user_sessions(db, user)  # rol değişince eski oturumlar düşer
        db.commit()
        print(f"{user.email} -> rol: {user.role}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
