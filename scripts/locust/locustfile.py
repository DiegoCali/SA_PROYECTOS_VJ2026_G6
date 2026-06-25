"""
Locustfile para pruebas de carga de Quetxal TV.
Simula usuarios concurrentes en rutas críticas del API Gateway.

Uso:
  locust -f locustfile.py --host=http://localhost:3000
  locust -f locustfile.py --host=$API_BASE_URL --headless --users=100 --spawn-rate=10 --run-time=5m --html=results.html --csv=results

Variables de entorno:
  API_BASE_URL         URL base del API Gateway (default: http://localhost:3000)
  TEST_USER_EMAIL      Email para login de prueba (default: loadtest@quetxal.tv)
  TEST_USER_PASSWORD   Password para login de prueba (default: LoadTest123!)
  TEST_ADMIN_EMAIL     Email del admin de prueba (default: admin@gmail.com)
  TEST_ADMIN_PASSWORD  Password del admin de prueba (default: admin123)
  CONTENT_SEED_IDS     Lista JSON de content IDs conocidos (opcional)
"""

import os
import json
import random
import logging
import itertools
from locust import HttpUser, task, between, events, TaskSet
import requests

# ── Configuración desde variables de entorno ──────────────────────────────────

API_BASE_URL = os.getenv("API_BASE_URL", "http://localhost:3000")

TEST_USER_EMAIL = os.getenv("TEST_USER_EMAIL", "loadtest@quetxal.tv")
TEST_USER_PASSWORD = os.getenv("TEST_USER_PASSWORD", "LoadTest123!")

TEST_ADMIN_EMAIL = os.getenv("TEST_ADMIN_EMAIL", "admin123@gmail.com")
TEST_ADMIN_PASSWORD = os.getenv("TEST_ADMIN_PASSWORD", "admin123")
TEST_USER_COUNT = int(os.getenv("TEST_USER_COUNT", "50"))
TEST_USER_PREFIX = os.getenv("TEST_USER_PREFIX", "loadtest")
TEST_USER_DOMAIN = os.getenv("TEST_USER_DOMAIN", "test.local")
PREPARE_USERS_ON_START = os.getenv("PREPARE_USERS_ON_START", "false").lower() == "true"

# Content IDs precargados (se intenta descubrir dinámicamente en on_start)
_SEED_IDS = os.getenv("CONTENT_SEED_IDS", "")
CONTENT_SEED_IDS = json.loads(_SEED_IDS) if _SEED_IDS else []

SEARCH_TERMS = ["accion", "comedia", "drama", "terror", "aventura", "ciencia ficcion"]
CURRENCIES = ["GTQ", "MXN", "EUR", "CRC", "USD"]

# Pool global de usuarios reales preparados antes de iniciar la carga.
_prepared_users = []
_user_cycle = None

# Caché global de content IDs descubiertos
_discovered_content_ids = list(CONTENT_SEED_IDS)

logger = logging.getLogger("locustfile")


# ── Helpers ───────────────────────────────────────────────────────────────────

def _get_content_id():
    """Devuelve un content ID aleatorio de los descubiertos o semilla."""
    pool = _discovered_content_ids or CONTENT_SEED_IDS
    if not pool:
        return None
    return random.choice(pool)


def _login(client, email, password):
    """Intenta login y devuelve (token, status_code)."""
    resp = client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
        name="/api/auth/login",
    )
    if resp.status_code == 200:
        try:
            return resp.json().get("accessToken"), 200
        except Exception:
            return None, resp.status_code
    return None, resp.status_code


def _register(client, name, email, password):
    """Registra un nuevo usuario y devuelve status_code."""
    resp = client.post(
        "/api/auth/register",
        json={"name": name, "email": email, "password": password},
        name="/api/auth/register",
    )
    return resp.status_code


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


def _prepare_session(base_url, email, password, display_name):
    """Crea/login de usuario real, asegura perfil y lo deja seleccionado."""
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
    return {"email": email, "password": password, "profile_id": profile_id}


def _prepare_load_users(base_url):
    global _prepared_users, _user_cycle

    prepared = []
    for email, name in _load_user_specs():
        try:
            prepared.append(_prepare_session(base_url, email, TEST_USER_PASSWORD, name))
        except Exception as exc:
            logger.warning("No se pudo preparar usuario %s: %s", email, exc)

    if not prepared:
        raise RuntimeError("No se pudo preparar ningún usuario de carga")

    _prepared_users = prepared
    _user_cycle = itertools.cycle(_prepared_users)
    logger.info("Usuarios reales preparados: %d", len(_prepared_users))


def _next_prepared_user():
    global _prepared_users, _user_cycle
    if not _prepared_users:
        _prepared_users = [
            {"email": email, "password": TEST_USER_PASSWORD, "profile_id": None}
            for email, _name in _load_user_specs()
        ]
        _user_cycle = itertools.cycle(_prepared_users)
    if not _user_cycle:
        return {"email": TEST_USER_EMAIL, "password": TEST_USER_PASSWORD, "profile_id": None}
    return next(_user_cycle)


def _load_user_specs():
    users = []
    fixed_email = TEST_USER_EMAIL.strip().lower()
    if fixed_email:
        users.append((fixed_email, "LoadTest User 0"))

    for idx in range(1, TEST_USER_COUNT + 1):
        email = f"{TEST_USER_PREFIX}_{idx:03d}@{TEST_USER_DOMAIN}".lower()
        users.append((email, f"LoadTest User {idx:03d}"))

    seen = set()
    unique_users = []
    for email, name in users:
        if email not in seen:
            seen.add(email)
            unique_users.append((email, name))
    return unique_users


# ── Eventos ───────────────────────────────────────────────────────────────────

@events.test_start.add_listener
def on_test_start(environment, **kwargs):
    logger.info("Iniciando prueba de carga en %s", environment.host)
    if PREPARE_USERS_ON_START:
        _prepare_load_users(environment.host)


@events.test_stop.add_listener
def on_test_stop(environment, **kwargs):
    stats = environment.stats
    logger.info("Prueba finalizada. Total requests: %d, Fallos: %d",
                stats.total.num_requests, stats.total.num_failures)


# ── User Classes ──────────────────────────────────────────────────────────────

class AnonymousUser(HttpUser):
    """
    Simula visitantes no autenticados:
    - Búsqueda de contenido
    - Vista de detalle de contenido
    - Consulta de planes de suscripción
    - Tipo de cambio
    - Resumen de calificaciones
    - Health check
    """
    weight = 4
    wait_time = between(1, 3)

    def on_start(self):
        self.content_ids = []
        # Descubrir content IDs mediante búsqueda
        for term in random.sample(SEARCH_TERMS, min(2, len(SEARCH_TERMS))):
            resp = self.client.get(
                "/api/search/content",
                params={"q": term},
                name="/api/search/content (descubrimiento)",
            )
            if resp.status_code == 200:
                try:
                    data = resp.json()
                    items = data if isinstance(data, list) else data.get("data", data.get("items", []))
                    for item in items[:5]:
                        cid = item.get("id") or item.get("contenido_id") or item.get("contentId")
                        if cid:
                            self.content_ids.append(cid)
                            if cid not in _discovered_content_ids:
                                _discovered_content_ids.append(cid)
                except Exception:
                    pass

    @task(5)
    def search_content(self):
        term = random.choice(SEARCH_TERMS)
        self.client.get(
            "/api/search/content",
            params={"q": term},
            name="/api/search/content",
        )

    @task(5)
    def view_content_detail(self):
        cid = _get_content_id() or (self.content_ids[0] if self.content_ids else None)
        if not cid:
            return
        self.client.get(f"/api/content/{cid}", name="/api/content/:id")

    @task(3)
    def view_plans(self):
        currency = random.choice(CURRENCIES)
        self.client.get(f"/api/plans?currency={currency}", name="/api/plans")

    @task(3)
    def get_exchange_rate(self):
        to_currency = random.choice([c for c in CURRENCIES if c != "USD"])
        self.client.get(
            f"/api/fx-service/exchange-rate/USD/{to_currency}",
            name="/api/fx-service/exchange-rate/:from/:to",
        )

    @task(2)
    def get_rating_summary(self):
        cid = _get_content_id() or (self.content_ids[0] if self.content_ids else None)
        if not cid:
            return
        self.client.get(
            f"/api/ratings/{cid}/summary",
            name="/api/ratings/:contentId/summary",
        )

    @task(1)
    def health_check(self):
        self.client.get("/api/health", name="/api/health")


class AuthenticatedUser(HttpUser):
    """
    Simula usuarios registrados con sesión activa:
    - Login / registro
    - Validación de sesión
    - Gestión de perfiles
    - Estado de suscripción
    - Calificación de contenido
    - Historial y recomendaciones
    """
    weight = 5
    wait_time = between(2, 5)

    def on_start(self):
        account = _next_prepared_user()
        self.email = account["email"]
        self.password = account["password"]
        self.token = None
        self.profile_id = account.get("profile_id")
        self.content_ids = []

        # Login contra usuarios reales ya preparados en test_start.
        token, status = _login(self.client, self.email, self.password)
        if token:
            self.token = token

        self._discover_profiles()
        if self.profile_id:
            self.client.post(
                f"/api/profiles/{self.profile_id}/select",
                headers=self._headers(),
                name="/api/profiles/:id/select",
            )
        self._discover_content()

    def _discover_profiles(self):
        resp = self.client.get(
            "/api/profiles",
            headers=self._headers(),
            name="/api/profiles (descubrimiento)",
        )
        if resp.status_code == 200:
            try:
                profiles = resp.json()
                items = _extract_items(profiles, "profiles")
                if items:
                    self.profile_id = items[0].get("id") or items[0].get("profileId")
            except Exception:
                pass

    def _discover_content(self):
        for term in random.sample(SEARCH_TERMS, min(1, len(SEARCH_TERMS))):
            resp = self.client.get(
                "/api/search/content",
                params={"q": term},
                headers=self._headers(),
                name="/api/search/content (descubrimiento auth)",
            )
            if resp.status_code == 200:
                try:
                    data = resp.json()
                    items = data if isinstance(data, list) else data.get("data", data.get("items", []))
                    for item in items[:3]:
                        cid = item.get("id") or item.get("contenido_id") or item.get("contentId")
                        if cid:
                            self.content_ids.append(cid)
                            if cid not in _discovered_content_ids:
                                _discovered_content_ids.append(cid)
                except Exception:
                    pass

    def _headers(self):
        h = {}
        if self.token:
            h["Authorization"] = f"Bearer {self.token}"
        return h

    @task(4)
    def validate_session(self):
        self.client.get(
            "/api/auth/session/validate",
            headers=self._headers(),
            name="/api/auth/session/validate",
        )

    @task(3)
    def list_profiles(self):
        self.client.get(
            "/api/profiles",
            headers=self._headers(),
            name="/api/profiles",
        )

    @task(3)
    def view_content_auth(self):
        cid = _get_content_id() or (self.content_ids[0] if self.content_ids else None)
        if not cid:
            return
        self.client.get(
            f"/api/content/{cid}",
            headers=self._headers(),
            name="/api/content/:id",
        )

    @task(3)
    def rate_content(self):
        cid = _get_content_id() or (self.content_ids[0] if self.content_ids else None)
        if not cid:
            return
        stars = random.randint(3, 5)
        self.client.post(
            f"/api/ratings/{cid}",
            json={"stars": stars},
            headers=self._headers(),
            name="/api/ratings/:contentId",
        )

    @task(2)
    def get_recommendations(self):
        self.client.get(
            "/api/recommendations?limit=10",
            headers=self._headers(),
            name="/api/recommendations",
        )

    @task(2)
    def get_history(self):
        self.client.get(
            "/api/history/recent?limit=20",
            headers=self._headers(),
            name="/api/history/recent",
        )

    @task(2)
    def subscription_status(self):
        self.client.get(
            "/api/subscriptions/status",
            headers=self._headers(),
            name="/api/subscriptions/status",
        )

    @task(1)
    def search_content_auth(self):
        term = random.choice(SEARCH_TERMS)
        self.client.get(
            "/api/search/content",
            params={"q": term},
            headers=self._headers(),
            name="/api/search/content",
        )


class AdminUser(HttpUser):
    """
    Simula administradores del panel:
    - Login como admin
    - Listar contenido (admin)
    - Consultar auditoría
    - Publicar contenido programado
    """
    weight = 1
    wait_time = between(3, 8)

    def on_start(self):
        self.token = None
        token, _ = _login(self.client, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD)
        if token:
            self.token = token

    def _headers(self):
        h = {}
        if self.token:
            h["Authorization"] = f"Bearer {self.token}"
        return h

    @task(5)
    def admin_list_content(self):
        self.client.get(
            "/api/admin/content?limit=20",
            headers=self._headers(),
            name="/api/admin/content",
        )

    @task(4)
    def admin_view_audit(self):
        self.client.get(
            "/api/admin/audit?limit=20",
            headers=self._headers(),
            name="/api/admin/audit",
        )

    @task(3)
    def admin_auth_audit(self):
        self.client.get(
            "/api/admin/audit/auth?limit=20",
            headers=self._headers(),
            name="/api/admin/audit/auth",
        )

    @task(2)
    def admin_subscription_audit(self):
        self.client.get(
            "/api/admin/audit/subscription?limit=20",
            headers=self._headers(),
            name="/api/admin/audit/subscription",
        )

    @task(1)
    def publish_scheduled(self):
        self.client.post(
            "/api/admin/content/publish-scheduled",
            json={},
            headers=self._headers(),
            name="/api/admin/content/publish-scheduled",
        )
