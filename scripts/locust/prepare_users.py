#!/usr/bin/env python3
"""Prepara usuarios reales para las pruebas de carga."""

import logging
import os

import requests

logger = logging.getLogger("prepare_users")
logging.basicConfig(level=logging.INFO, format="[%(levelname)s] %(message)s")


def _extract_items(payload, key):
    if isinstance(payload, list):
        return payload
    if not isinstance(payload, dict):
        return []
    value = payload.get(key) or payload.get("data") or payload.get("items") or []
    return value if isinstance(value, list) else []


def _extract_profile_id(payload):
    if not isinstance(payload, dict):
        return None
    profile = payload.get("profile") or payload.get("data") or payload
    if isinstance(profile, dict):
        return profile.get("id") or profile.get("profileId")
    return None


def _load_user_specs():
    test_user_email = os.getenv("TEST_USER_EMAIL", "loadtest@quetxal.tv")
    test_user_count = int(os.getenv("TEST_USER_COUNT", "50"))
    test_user_prefix = os.getenv("TEST_USER_PREFIX", "loadtest")
    test_user_domain = os.getenv("TEST_USER_DOMAIN", "test.local")

    users = []
    fixed_email = test_user_email.strip().lower()
    if fixed_email:
        users.append((fixed_email, "LoadTest User 0"))

    for idx in range(1, test_user_count + 1):
        email = f"{test_user_prefix}_{idx:03d}@{test_user_domain}".lower()
        users.append((email, f"LoadTest User {idx:03d}"))

    unique_users = []
    for email, name in users:
        if email not in {u[0] for u in unique_users}:
            unique_users.append((email, name))
    return unique_users


def _prepare_session(base_url, email, password, display_name):
    session = requests.Session()
    login = session.post(
        f"{base_url}/api/auth/login",
        json={"email": email, "password": password},
        timeout=15,
    )

    if login.status_code in (401, 404):
        register = session.post(
            f"{base_url}/api/auth/register",
            json={"name": display_name, "email": email, "password": password},
            timeout=20,
        )
        register.raise_for_status()
    else:
        login.raise_for_status()

    profiles_resp = session.get(f"{base_url}/api/profiles", timeout=15)
    profiles_resp.raise_for_status()
    profiles = _extract_items(profiles_resp.json(), "profiles")

    if profiles:
        profile_id = _extract_profile_id(profiles[0])
    else:
        created = session.post(
            f"{base_url}/api/profiles",
            json={
                "displayName": "Principal",
                "avatarUrl": "",
                "maturityLevel": "GENERAL",
            },
            timeout=20,
        )
        created.raise_for_status()
        profile_id = _extract_profile_id(created.json())

    if not profile_id:
        raise RuntimeError(f"No se pudo resolver perfil para {email}")

    selected = session.post(f"{base_url}/api/profiles/{profile_id}/select", timeout=15)
    selected.raise_for_status()
    return email


def main():
    base_url = os.environ["API_BASE_URL"]
    password = os.getenv("TEST_USER_PASSWORD", "LoadTest123!")
    prepared = []

    for email, name in _load_user_specs():
        try:
            prepared.append(_prepare_session(base_url, email, password, name))
        except Exception as exc:
            logger.warning("No se pudo preparar usuario %s: %s", email, exc)

    if not prepared:
        raise SystemExit("No se pudo preparar ningún usuario de carga")

    logger.info("Usuarios reales preparados: %d", len(prepared))


if __name__ == "__main__":
    main()
