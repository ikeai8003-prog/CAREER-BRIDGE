import json
import time
import urllib.error
import urllib.request
import sys

BASE_URL = "http://localhost:8080/api"

def make_request(endpoint, method="GET", payload=None, token=None):
    url = f"{BASE_URL}{endpoint}"
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            body = resp.read().decode("utf-8")
            return resp.status, json.loads(body) if body else {}
    except urllib.error.HTTPError as err:
        body = err.read().decode("utf-8")
        try:
            parsed = json.loads(body)
        except Exception:
            parsed = {"raw": body}
        return err.code, parsed

def run_tests():
    print("=" * 70)
    print("CAREERBRIDGE RECRUITER REJECTION WORKFLOW - AUTOMATED TEST SUITE")
    print("=" * 70)
    
    # 1. Admin login to get admin JWT
    print("\n[Step 1] Authenticating platform administrator...")
    status, res = make_request("/auth/demo-login", "POST", {"role": "ADMIN"})
    assert status == 200, f"Admin demo login failed: {res}"
    admin_token = res["token"]
    print(f"  -> Admin authenticated successfully. User: {res['user']['email']}")

    # 2. Register a new test recruiter
    ts = int(time.time())
    recruiter_email = f"test.recruiter.{ts}@techcorp-evaluation.com"
    recruiter_password = "Password@123"
    print(f"\n[Step 2] Registering new recruiter: {recruiter_email}...")
    reg_payload = {
        "email": recruiter_email,
        "password": recruiter_password,
        "fullName": f"Alex Vance {ts}",
        "phone": "9876543210",
        "role": "EMPLOYER",
        "companyName": "TechCorp Global Innovations",
        "targetRole": "Principal Talent Partner",
        "previousCompany": "TechCorp Global Innovations",
        "bio": "Specialized in hiring mid-to-senior returning software engineers.",
        "skills": "Technical Recruiting, Engineering Leadership"
    }
    status, res = make_request("/auth/register", "POST", reg_payload)
    assert status in (200, 201), f"Recruiter registration failed: {res}"
    recruiter_id = res["user"]["id"]
    print(f"  -> Registered successfully. Recruiter ID: {recruiter_id}")

    # 3. Verify recruiter cannot login while PENDING
    print("\n[Step 3] Verifying login attempt while in PENDING status...")
    status, res = make_request("/auth/login", "POST", {
        "email": recruiter_email,
        "password": recruiter_password,
        "role": "EMPLOYER"
    })
    print(f"  -> HTTP status: {status}, response: {res}")
    assert status == 403, f"Expected 403 Forbidden for pending recruiter, got {status}"
    assert "pending verification" in res.get("message", "").lower() or res.get("code") == "RECRUITER_PENDING", \
        f"Unexpected message for pending recruiter: {res}"
    print("  -> Correctly blocked pending recruiter with 403 Forbidden.")

    # 4. Admin approves the recruiter
    print("\n[Step 4] Admin approving recruiter...")
    status, res = make_request(f"/admin/recruiters/{recruiter_id}/verify", "POST", {
        "status": "APPROVED",
        "remarks": "Corporate credentials and LinkedIn profile verified."
    }, token=admin_token)
    assert status == 200, f"Admin recruiter approval failed: {res}"
    print(f"  -> Recruiter approved by admin: {res.get('message', 'OK')}")

    # 5. Recruiter logs in successfully
    print("\n[Step 5] Recruiter logging in after approval...")
    status, res = make_request("/auth/login", "POST", {
        "email": recruiter_email,
        "password": recruiter_password,
        "role": "EMPLOYER"
    })
    assert status == 200, f"Recruiter login failed: {res}"
    recruiter_jwt = res["token"]
    print(f"  -> Recruiter logged in successfully. User status: {res['user'].get('status')}")

    # 6. Recruiter accesses protected endpoints with active session
    print("\n[Step 6] Recruiter accessing protected endpoints with active session...")
    status, res = make_request("/employer/verification-status", "GET", token=recruiter_jwt)
    assert status == 200, f"Failed to get verification status: {res}"
    print(f"  -> /employer/verification-status: {res.get('status')}, isVerified: {res.get('isVerified')}")

    status, res = make_request("/employer/metrics", "GET", token=recruiter_jwt)
    assert status == 200, f"Failed to get employer metrics: {res}"
    print(f"  -> /employer/metrics HTTP 200 OK. Total jobs: {res.get('metrics', {}).get('totalJobs')}")

    # 7. Admin rejects the recruiter while session is active
    rejection_reason = "Corporate registration documents failed validation with state registrar."
    print(f"\n[Step 7] Admin rejects recruiter with reason: '{rejection_reason}'...")
    status, res = make_request(f"/admin/recruiters/{recruiter_id}/verify", "POST", {
        "status": "REJECTED",
        "remarks": rejection_reason
    }, token=admin_token)
    assert status == 200, f"Admin reject failed: {res}"
    print(f"  -> Admin rejection response: {res.get('message')}")

    # 8. Recruiter attempts to access protected endpoints with OLD JWT -> MUST BE REJECTED (403)
    print("\n[Step 8] Recruiter attempts request with existing active JWT token...")
    status, res = make_request("/employer/metrics", "GET", token=recruiter_jwt)
    print(f"  -> HTTP status: {status}, response: {res}")
    assert status == 403, f"Expected 403 Forbidden with old JWT after rejection, got {status}: {res}"
    assert res.get("code") == "RECRUITER_REJECTED", f"Expected code RECRUITER_REJECTED, got {res.get('code')}"
    assert rejection_reason in res.get("rejectionReason", ""), f"Rejection reason not returned: {res}"
    print("  -> Active session was immediately revoked on the backend!")

    # 9. Recruiter attempts to refresh token -> MUST BE REJECTED (403)
    print("\n[Step 9] Recruiter attempts token refresh with old JWT...")
    status, res = make_request("/auth/refresh-token", "POST", {"refreshToken": recruiter_jwt})
    print(f"  -> HTTP status: {status}, response: {res}")
    assert status == 403, f"Expected 403 for refresh token, got {status}"
    print("  -> Refresh token rejected with 403 Forbidden.")

    # 10. Recruiter attempts future login -> MUST BE BLOCKED (403) with exact message
    print("\n[Step 10] Recruiter attempts new login attempt...")
    status, res = make_request("/auth/login", "POST", {
        "email": recruiter_email,
        "password": recruiter_password,
        "role": "EMPLOYER"
    })
    print(f"  -> HTTP status: {status}, response: {res}")
    assert status == 403, f"Expected 403 Forbidden on login, got {status}"
    assert res.get("code") == "RECRUITER_REJECTED", f"Expected code RECRUITER_REJECTED, got {res.get('code')}"
    expected_msg_snippet = "Your recruiter registration has been rejected by the CareerBridge administration team"
    msg = res.get("message") or res.get("error", "")
    assert expected_msg_snippet in msg, f"Required message snippet not found in: {res}"
    assert rejection_reason in msg or rejection_reason in res.get("rejectionReason", ""), \
        f"Rejection reason not returned in login error: {res}"
    print("  -> Future login attempt successfully blocked with required message and rejection reason!")

    # 11. Admin views recruiter list -> Recruiter data still exists, status is REJECTED
    print("\n[Step 11] Verifying recruiter record preserved in admin directory...")
    status, res = make_request("/admin/recruiters", "GET", token=admin_token)
    assert status == 200, f"Admin get recruiters failed: {res}"
    recruiters = res.get("recruiters", [])
    target = next((r for r in recruiters if r["id"] == recruiter_id or r.get("email") == recruiter_email), None)
    assert target is not None, "Recruiter record was improperly deleted!"
    comp = target.get("company") or {}
    print(f"  -> Recruiter record found. Status: {target.get('status')}, Company verificationStatus: {comp.get('verificationStatus')}")
    assert comp.get("verificationStatus") == "REJECTED", f"Expected REJECTED, got {comp.get('verificationStatus')}"
    assert comp.get("verificationRemarks") == rejection_reason, f"Remarks mismatch: {comp.get('verificationRemarks')}"
    print("  -> Recruiter account preserved with complete audit details.")

    # 12. Admin reinstates the recruiter
    print("\n[Step 12] Admin reinstates recruiter...")
    status, res = make_request(f"/admin/recruiters/{recruiter_id}/verify", "POST", {
        "status": "APPROVED",
        "remarks": "Appeals review completed. Verified by administration."
    }, token=admin_token)
    assert status == 200, f"Reinstatement failed: {res}"
    print(f"  -> Reinstated: {res.get('message')}")

    # 13. Recruiter logs in again after reinstatement
    print("\n[Step 13] Recruiter logs in after reinstatement...")
    status, res = make_request("/auth/login", "POST", {
        "email": recruiter_email,
        "password": recruiter_password,
        "role": "EMPLOYER"
    })
    assert status == 200, f"Login failed after reinstatement: {res}"
    new_jwt = res["token"]
    status, res = make_request("/employer/metrics", "GET", token=new_jwt)
    assert status == 200, f"Metrics call failed after reinstatement: {res}"
    print(f"  -> Access restored! Metrics HTTP 200 OK.")

    # 14. Verify other roles continue to work seamlessly
    print("\n[Step 14] Verifying other roles unaffected...")
    for role, journey in [
        ("RETURNER", "PREGNANT"),
        ("RETURNER", "MATERNITY_LEAVE"),
        ("RETURNER", "CAREER_BREAK"),
        ("EMPLOYER", None),
        ("ADMIN", None),
        ("HOSPITAL_ADMIN", None)
    ]:
        payload = {"role": role}
        if journey:
            payload["journey"] = journey
        status, res = make_request("/auth/demo-login", "POST", payload)
        assert status == 200, f"Demo login failed for role {role} ({journey}): {res}"
        print(f"  -> Demo login for {role} ({journey or 'standard'}) OK.")

    print("\n" + "=" * 70)
    print("ALL 14 RECRUITER REJECTION WORKFLOW SCENARIOS PASSED PERFECTLY!")
    print("=" * 70)

if __name__ == "__main__":
    run_tests()
