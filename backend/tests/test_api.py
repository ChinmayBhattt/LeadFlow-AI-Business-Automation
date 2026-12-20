import os
import tempfile

# Test run ke liye isolated temp SQLite DB set karo
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["JWT_SECRET_KEY"] = "test_secret_key_only"

from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def register_and_get_headers(name: str, email: str, password: str = "secret123"):
    res = client.post(
        "/auth/register",
        json={"name": name, "email": email, "password": password},
    )
    assert res.status_code == 201
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_check():
    res = client.get("/")
    assert res.status_code == 200
    assert res.json()["message"] == "LeadFlow AI Backend is Running"


def test_protected_routes_require_token():
    assert client.get("/leads").status_code == 401
    assert client.get("/stats").status_code == 401
    assert client.get("/auth/me").status_code == 401


def test_register_login_and_duplicate_email():
    headers = register_and_get_headers("Alice", "alice@test.com")

    # Duplicate email blocked
    dup = client.post(
        "/auth/register",
        json={"name": "Alice 2", "email": "alice@test.com", "password": "secret123"},
    )
    assert dup.status_code == 400

    # Wrong password rejected
    bad_login = client.post(
        "/auth/login",
        json={"email": "alice@test.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    # Valid login works
    good_login = client.post(
        "/auth/login",
        json={"email": "alice@test.com", "password": "secret123"},
    )
    assert good_login.status_code == 200
    assert "access_token" in good_login.json()

    me = client.get("/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "alice@test.com"


def test_multi_user_lead_isolation():
    headers_a = register_and_get_headers("User A", "usera@test.com")
    headers_b = register_and_get_headers("User B", "userb@test.com")

    # User A creates a lead
    create_res = client.post(
        "/leads",
        json={"name": "Lead One", "email": "client@acme.com", "status": "New"},
        headers=headers_a,
    )
    assert create_res.status_code == 201
    lead_id = create_res.json()["id"]

    # User B cannot see, update, or delete User A's lead
    assert client.get("/leads", headers=headers_b).json() == []
    assert client.get(f"/leads/{lead_id}", headers=headers_b).status_code == 404
    assert (
        client.put(
            f"/leads/{lead_id}",
            json={"status": "Converted"},
            headers=headers_b,
        ).status_code
        == 404
    )
    assert client.delete(f"/leads/{lead_id}", headers=headers_b).status_code == 404

    # User B CAN independently add a lead with the same email
    create_b = client.post(
        "/leads",
        json={"name": "Lead One Copy", "email": "client@acme.com", "status": "New"},
        headers=headers_b,
    )
    assert create_b.status_code == 201
