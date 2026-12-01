import json
import tempfile
import unittest
from pathlib import Path

import app as syllabus_app


class SyllabusIQTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        root = Path(self.temp_dir.name)
        syllabus_app.DATA_DIR = root / "data"
        syllabus_app.USER_REGISTRY_FILE = syllabus_app.DATA_DIR / "users.json"
        syllabus_app.USER_DATA_DIR = syllabus_app.DATA_DIR / "user-data"
        syllabus_app.app.config.update(TESTING=True, SECRET_KEY="test-secret-key")
        self.client = syllabus_app.app.test_client()

    def tearDown(self):
        self.temp_dir.cleanup()

    def valid_data(self):
        return {
            "courses": [{"code": "SOEN 287", "name": "SOEN 287", "color": "#2563eb"}],
            "assessments": [{
                "id": "assessment-1", "title": "Assignment 1",
                "course": "SOEN 287", "dueDate": "2026-12-01",
                "priority": "high", "completed": False
            }],
            "plannedTasks": [{
                "id": 123, "title": "Work on Assignment 1",
                "assessmentId": "assessment-1", "plannedDate": "2026-11-25",
                "estimatedDuration": 60, "completed": False
            }]
        }

    def csrf_token(self, client=None):
        client = client or self.client
        client.get("/auth")
        with client.session_transaction() as current_session:
            return current_session["csrf_token"]

    def register(self, email="student@example.com", password="strong-password-123", client=None):
        client = client or self.client
        token = self.csrf_token(client)
        return client.post("/register", data={
            "email": email, "password": password, "csrf_token": token
        }, follow_redirects=False)

    def login(self, email="student@example.com", password="strong-password-123", client=None):
        client = client or self.client
        token = self.csrf_token(client)
        return client.post("/login", data={
            "email": email, "password": password, "csrf_token": token
        }, follow_redirects=False)

    def api_headers(self, client=None):
        client = client or self.client
        with client.session_transaction() as current_session:
            return {"X-CSRF-Token": current_session["csrf_token"]}

    def test_registration_creates_account_and_logs_user_in(self):
        response = self.register()
        self.assertEqual(response.status_code, 302)
        self.assertEqual(response.headers["Location"], "/")
        registry = json.loads(syllabus_app.USER_REGISTRY_FILE.read_text(encoding="utf-8"))
        account = registry["student@example.com"]
        self.assertNotEqual(account["password_hash"], "strong-password-123")
        from werkzeug.security import check_password_hash
        self.assertTrue(check_password_hash(account["password_hash"], "strong-password-123"))
        self.assertEqual(self.client.get("/api/data").status_code, 200)

    def test_duplicate_email_is_rejected_case_insensitively(self):
        self.register()
        other_client = syllabus_app.app.test_client()
        response = self.register(email="STUDENT@example.com", client=other_client)
        self.assertEqual(response.status_code, 409)

    def test_login_succeeds_with_correct_password(self):
        self.register()
        self.client.post("/logout", data={"csrf_token": self.csrf_token()})
        response = self.login()
        self.assertEqual(response.status_code, 302)
        self.assertEqual(self.client.get("/").status_code, 200)

    def test_wrong_password_is_rejected_with_generic_message(self):
        self.register()
        other_client = syllabus_app.app.test_client()
        response = self.login(password="incorrect-password", client=other_client)
        self.assertEqual(response.status_code, 401)
        self.assertIn(b"Email or password is incorrect", response.data)

    def test_logout_clears_session(self):
        self.register()
        response = self.client.post("/logout", data={"csrf_token": self.csrf_token()})
        self.assertEqual(response.status_code, 302)
        self.assertEqual(self.client.get("/api/data").status_code, 401)

    def test_dashboard_redirects_when_not_authenticated(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 302)
        self.assertEqual(response.headers["Location"], "/auth")

    def test_api_is_protected_when_not_authenticated(self):
        self.assertEqual(self.client.get("/api/data").status_code, 401)
        self.assertEqual(self.client.put("/api/data", json=self.valid_data()).status_code, 401)

    def test_user_a_cannot_read_or_overwrite_user_b_data(self):
        self.register(email="a@example.com")
        self.client.put("/api/data", json=self.valid_data(), headers=self.api_headers())
        client_b = syllabus_app.app.test_client()
        self.register(email="b@example.com", client=client_b)
        self.assertEqual(client_b.get("/api/data").json["courses"], [])
        other_data = {"courses": [], "assessments": [], "plannedTasks": [], "user_id": "a"}
        saved = client_b.put("/api/data", json=other_data, headers=self.api_headers(client_b))
        self.assertEqual(saved.status_code, 200)
        self.assertNotEqual(saved.json["data"]["user_id"], "a")
        self.assertEqual(self.client.get("/api/data").json["courses"][0]["code"], "SOEN 287")

    def test_data_persists_after_logout_and_login(self):
        self.register()
        self.client.put("/api/data", json=self.valid_data(), headers=self.api_headers())
        self.client.post("/logout", data={"csrf_token": self.csrf_token()})
        self.login()
        loaded = self.client.get("/api/data")
        self.assertEqual(loaded.status_code, 200)
        self.assertEqual(loaded.json["assessments"][0]["id"], "assessment-1")

    def test_existing_persistence_validation_still_works(self):
        self.register()
        headers = self.api_headers()
        saved = self.client.put("/api/data", json=self.valid_data(), headers=headers)
        loaded = self.client.get("/api/data")
        self.assertEqual(saved.status_code, 200)
        self.assertEqual(loaded.status_code, 200)
        self.assertEqual(loaded.json["plannedTasks"][0]["assessmentId"], "assessment-1")


    def test_assessment_workload_is_saved(self):
        self.register()
        data = self.valid_data()
        data["assessments"][0]["estimatedWorkloadMinutes"] = 480
        response = self.client.put("/api/data", json=data, headers=self.api_headers())
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["data"]["assessments"][0]["estimatedWorkloadMinutes"], 480)

    def test_assessment_workload_must_be_in_valid_range(self):
        self.register()
        data = self.valid_data()
        data["assessments"][0]["estimatedWorkloadMinutes"] = 0
        response = self.client.put("/api/data", json=data, headers=self.api_headers())
        self.assertEqual(response.status_code, 400)

    def test_old_assessments_without_workload_remain_valid(self):
        self.register()
        response = self.client.put("/api/data", json=self.valid_data(), headers=self.api_headers())
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("estimatedWorkloadMinutes", response.json["data"]["assessments"][0])

    def test_invalid_assessment_course_is_rejected(self):
        self.register()
        data = self.valid_data()
        data["assessments"][0]["course"] = "UNKNOWN 100"
        response = self.client.put("/api/data", json=data, headers=self.api_headers())
        self.assertEqual(response.status_code, 400)

    def test_planned_task_must_reference_an_assessment(self):
        self.register()
        data = self.valid_data()
        data["plannedTasks"][0]["assessmentId"] = "missing"
        response = self.client.put("/api/data", json=data, headers=self.api_headers())
        self.assertEqual(response.status_code, 400)

    def test_non_json_request_is_rejected(self):
        self.register()
        response = self.client.put("/api/data", data="not json", content_type="text/plain", headers=self.api_headers())
        self.assertEqual(response.status_code, 415)

    def test_malformed_json_is_rejected(self):
        self.register()
        response = self.client.put("/api/data", data='{"courses":', content_type="application/json", headers=self.api_headers())
        self.assertEqual(response.status_code, 400)

    def test_state_changing_api_requires_csrf_token(self):
        self.register()
        response = self.client.put("/api/data", json=self.valid_data())
        self.assertEqual(response.status_code, 400)

    def test_health_endpoint_is_public(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json, {"status": "ok"})


if __name__ == "__main__":
    unittest.main()
