import base64
import os
import sys
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Use isolated test SQLite DB so tests never collide with a running local server
TEST_DB = BACKEND_DIR / "test_umeed.db"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB.as_posix()}"

from db import init_db, engine  # noqa: E402
from main import app  # noqa: E402


@pytest.fixture(scope="module", autouse=True)
async def setup_test_db():
    await init_db()
    yield
    if engine is not None:
        await engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()


@pytest.mark.anyio
async def test_health_and_tts_languages():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/health")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "ok"

        tts_res = await client.get("/api/tts/languages")
        assert tts_res.status_code == 200
        langs = tts_res.json()
        assert "hinglish" in langs or "languages" in langs


@pytest.mark.anyio
async def test_full_auth_and_domain_crud_flow():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 0. Protected routes reject unauthenticated requests
        unauth_children = await client.get("/api/children")
        assert unauth_children.status_code == 401
        unauth_upload = await client.post(
            "/uploads",
            json={"filename": "unauth.png", "data_base64": "AAAA"},
        )
        assert unauth_upload.status_code == 401

        # 1. Register
        reg = await client.post(
            "/api/auth/register",
            json={
                "name": "Test Parent",
                "email": "testparent@umeed.test",
                "password": "securepassword123",
                "role": "parent",
            },
        )
        assert reg.status_code == 201
        token = reg.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # 2. Login
        login = await client.post(
            "/api/auth/login",
            json={"email": "testparent@umeed.test", "password": "securepassword123"},
        )
        assert login.status_code == 200
        assert login.json()["user"]["email"] == "testparent@umeed.test"

        # 3. Consent & Accessibility
        c_res = await client.patch("/api/auth/consent", headers=headers, json={"consent_accepted": True})
        assert c_res.status_code == 200
        assert c_res.json()["user"]["consent_accepted"] is True

        a_res = await client.patch(
            "/api/auth/accessibility",
            headers=headers,
            json={"fontSize": "large", "reducedMotion": True},
        )
        assert a_res.status_code == 200
        assert a_res.json()["user"]["accessibility"]["fontSize"] == "large"

        # 4. Create Child Profile
        child_res = await client.post(
            "/api/children",
            headers=headers,
            json={
                "name": "Aarav",
                "age": 7,
                "diagnosis": "Autism",
                "preferredLanguage": "hinglish",
                "sensoryPreferences": ["Low noise"],
                "avatarColor": "coral",
            },
        )
        assert child_res.status_code == 201
        child_id = child_res.json()["id"]

        # 5. Story CRUD
        story_res = await client.post(
            "/api/stories",
            headers=headers,
            json={
                "childId": child_id,
                "title": "Aarav's Birthday Party",
                "skillArea": "Social situations",
                "scenario": "birthday",
                "jobKind": "swap",
                "status": "pending",
            },
        )
        assert story_res.status_code == 201
        story_id = story_res.json()["id"]

        patch_s = await client.patch(
            f"/api/stories/{story_id}",
            headers=headers,
            json={"favorite": True, "reaction": "happy"},
        )
        assert patch_s.status_code == 200
        assert patch_s.json()["favorite"] is True

        # 6. VR Session, ATEC, Care Message
        vr_res = await client.post(
            "/api/vr-sessions",
            headers=headers,
            json={
                "childId": child_id,
                "scenarioId": "vr-classroom",
                "title": "Indian Classroom",
                "language": "hinglish",
                "durationSec": 600,
                "comfortRating": 5,
                "completed": True,
            },
        )
        assert vr_res.status_code == 201

        atec_res = await client.post(
            "/api/atec",
            headers=headers,
            json={
                "childId": child_id,
                "speechScore": 3,
                "sociabilityScore": 4,
                "sensoryScore": 2,
                "healthScore": 3,
            },
        )
        assert atec_res.status_code == 201
        assert atec_res.json()["totalScore"] == 12

        msg_res = await client.post(
            "/api/messages",
            headers=headers,
            json={"childId": child_id, "body": "Great progress in VR classroom today!"},
        )
        assert msg_res.status_code == 201

        # 7. Upload child photo (authenticated)
        png_1x1 = base64.b64encode(
            b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4"
        ).decode("ascii")
        up_res = await client.post(
            "/uploads",
            headers=headers,
            json={"filename": "child_test.png", "data_base64": png_1x1},
        )
        assert up_res.status_code == 201
        assert up_res.json()["path"].startswith("uploads/")

        # 8. Export user data & delete account
        exp_res = await client.get("/api/auth/export", headers=headers)
        assert exp_res.status_code == 200
        exp_data = exp_res.json()
        assert len(exp_data["children"]) == 1
        assert len(exp_data["atecAssessments"]) == 1

        del_res = await client.delete("/api/auth/account", headers=headers)
        assert del_res.status_code == 204
        me_after = await client.get("/api/auth/me", headers=headers)
        assert me_after.status_code == 401
