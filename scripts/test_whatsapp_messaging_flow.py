import json
import urllib.request
import urllib.error
import sys

BASE_URL = "http://localhost:8080"

def request(method, path, data=None, token=None):
    url = f"{BASE_URL}{path}"
    body = json.dumps(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=body, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req) as resp:
            content = resp.read().decode("utf-8")
            return resp.status, json.loads(content) if content else {}
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8")
        try:
            return e.code, json.loads(err_body)
        except Exception:
            return e.code, {"raw": err_body}

def post(path, data=None, token=None):
    return request("POST", path, data, token)

def get(path, token=None):
    return request("GET", path, None, token)

def patch(path, data=None, token=None):
    return request("PATCH", path, data, token)

print("=" * 70)
print("RUNNING E2E WHATSAPP-STYLE TWO-WAY MESSAGING VERIFICATION SUITE")
print("=" * 70)

# 1. Login as pregnant patient
status, pat_auth = post("/api/auth/demo-login", {"role": "returner", "journey": "pregnant"})
assert status == 200, f"Patient login failed: {pat_auth}"
patient_token = pat_auth["token"]
patient_id = pat_auth["user"]["id"]
patient_name = pat_auth["user"].get("profile", {}).get("fullName", "Patient")
print(f"✓ Step 1: Authenticated Patient '{patient_name}' (ID: {patient_id})")

# 2. Login as hospital staff
status, hosp_auth = post("/api/auth/demo-login", {"role": "hospital"})
assert status == 200, f"Hospital login failed: {hosp_auth}"
hospital_token = hosp_auth["token"]
hospital_user_id = hosp_auth["user"]["id"]
print(f"✓ Step 2: Authenticated Hospital Staff (User ID: {hospital_user_id})")

# 3. Get hospital facility ID
status, my_hosp = get("/api/hospital/profile", token=hospital_token)
hospital_id = my_hosp["hospital"]["id"]
hospital_name = my_hosp["hospital"]["name"]
print(f"✓ Step 3: Linked Hospital Facility '{hospital_name}' (ID: {hospital_id})")

# Grant consent / access so messaging is authorized
post("/api/healthcare/patient-access", {
    "hospitalId": hospital_id,
    "consentStatus": "GRANTED",
    "shareMedicalRecords": True,
    "sharePregnancyTimeline": True
}, token=patient_token)

# -------------------------------------------------------------
# FLOW A: PATIENT SENDS MESSAGE TO HOSPITAL
# -------------------------------------------------------------
print("\n--- Testing Patient -> Hospital Flow & WhatsApp Ticks ---")
status, send_resp = post(f"/api/healthcare/patient/messages/{hospital_id}", {
    "messageText": "Hello Care Team, what time should I arrive for the 24-week anomaly scan?"
}, token=patient_token)
assert status in (200, 201), f"Failed to send patient message: {send_resp}"
msg_a = send_resp.get("item") if isinstance(send_resp.get("item"), dict) else send_resp.get("message")
assert isinstance(msg_a, dict), f"Expected message dictionary, got {send_resp}"
msg_a_id = msg_a["id"]
print(f"✓ Step 4: Patient sent message ID: {msg_a_id}")
print(f"   Status: {msg_a['status']} | deliveredAt: {msg_a.get('deliveredAt')} | isReadByHospital: {msg_a['isReadByHospital']}")
assert msg_a["status"] == "SENT", f"Expected SENT status, got {msg_a['status']}"
assert msg_a.get("deliveredAt") is None, "deliveredAt should be None on initial send"
assert not msg_a["isReadByHospital"], "isReadByHospital should be False"
print("   -> STATE 1 VERIFIED: 1 GREY TICK (Sent & recorded in MySQL)")

# 5. Hospital checks inbox / loads patient thread
status, hosp_messages_resp = get(f"/api/hospital/messages/{patient_id}", token=hospital_token)
assert status == 200, f"Failed to get hospital messages: {hosp_messages_resp}"
hosp_messages = hosp_messages_resp.get("messages", [])
matching_a = next((m for m in hosp_messages if m["id"] == msg_a_id), None)
assert matching_a is not None, "Message not found in hospital thread"
print(f"✓ Step 5: Hospital recipient loaded patient thread.")
print(f"   Status: {matching_a['status']} | deliveredAt: {matching_a.get('deliveredAt')} | isReadByHospital: {matching_a['isReadByHospital']}")
assert matching_a["status"] in ("DELIVERED", "READ"), f"Expected DELIVERED or READ, got {matching_a['status']}"
assert matching_a.get("deliveredAt") is not None, "deliveredAt MUST be populated when recipient inbox fetches"
print("   -> STATE 2 VERIFIED: 2 GREY TICKS (Delivered to recipient inbox)")

# 6. Hospital marks message as read
status, read_resp = patch(f"/api/hospital/messages/{msg_a_id}/read", {}, token=hospital_token)
assert status == 200, f"Failed to mark read: {read_resp}"
read_msg_a = read_resp.get("item") if isinstance(read_resp.get("item"), dict) else read_resp.get("message", {})
print(f"✓ Step 6: Hospital marked message as READ.")
print(f"   Status: {read_msg_a['status']} | readAt: {read_msg_a.get('readAt')} | isReadByHospital: {read_msg_a['isReadByHospital']}")
assert read_msg_a["status"] == "READ", f"Expected READ, got {read_msg_a['status']}"
assert read_msg_a["isReadByHospital"] is True, "isReadByHospital must be True"
assert read_msg_a.get("readAt") is not None, "readAt timestamp must be recorded"
print("   -> STATE 3 VERIFIED: 2 BLUE TICKS (Recipient opened & read message)")

# -------------------------------------------------------------
# FLOW B: HOSPITAL REPLIES TO PATIENT
# -------------------------------------------------------------
print("\n--- Testing Hospital -> Patient Flow & WhatsApp Ticks ---")
status, hosp_reply_resp = post(f"/api/hospital/messages/{patient_id}", {
    "messageText": "Please arrive 15 minutes prior to your scan with a full bladder and your scan record book.",
    "replyToMessageId": msg_a_id
}, token=hospital_token)
assert status in (200, 201), f"Failed to send hospital reply: {hosp_reply_resp}"
msg_b = hosp_reply_resp.get("item") if isinstance(hosp_reply_resp.get("item"), dict) else hosp_reply_resp.get("message")
assert isinstance(msg_b, dict), f"Expected message dict, got {hosp_reply_resp}"
msg_b_id = msg_b["id"]
print(f"✓ Step 7: Hospital sent clinical reply ID: {msg_b_id} (In reply to {msg_b['replyToMessageId']})")
print(f"   Status: {msg_b['status']} | deliveredAt: {msg_b.get('deliveredAt')} | isReadByPatient: {msg_b['isReadByPatient']}")
assert msg_b["status"] == "SENT", f"Expected SENT status, got {msg_b['status']}"
assert msg_b.get("deliveredAt") is None, "deliveredAt should be None on initial send"
assert not msg_b["isReadByPatient"], "isReadByPatient should be False"
print("   -> STATE 1 VERIFIED: 1 GREY TICK (Sent from hospital care desk)")

# 8. Patient checks inbox / loads messages
status, pat_messages_resp = get(f"/api/healthcare/patient/messages/{hospital_id}", token=patient_token)
assert status == 200, f"Failed to get patient messages: {pat_messages_resp}"
pat_messages = pat_messages_resp.get("messages", [])
matching_b = next((m for m in pat_messages if m["id"] == msg_b_id), None)
assert matching_b is not None, "Hospital message not found in patient inbox"
print(f"✓ Step 8: Patient recipient loaded hospital message thread.")
print(f"   Status: {matching_b['status']} | deliveredAt: {matching_b.get('deliveredAt')} | isReadByPatient: {matching_b['isReadByPatient']}")
assert matching_b["status"] in ("DELIVERED", "READ"), f"Expected DELIVERED or READ, got {matching_b['status']}"
assert matching_b.get("deliveredAt") is not None, "deliveredAt MUST be populated when patient fetches thread"
print("   -> STATE 2 VERIFIED: 2 GREY TICKS (Delivered to patient inbox)")

# 9. Patient marks message as read
status, pat_read_resp = patch(f"/api/healthcare/patient/messages/{msg_b_id}/read", {}, token=patient_token)
assert status == 200, f"Failed to mark read: {pat_read_resp}"
read_msg_b = pat_read_resp.get("item") if isinstance(pat_read_resp.get("item"), dict) else pat_read_resp.get("message", {})
print(f"✓ Step 9: Patient marked message as READ.")
print(f"   Status: {read_msg_b['status']} | readAt: {read_msg_b.get('readAt')} | isReadByPatient: {read_msg_b['isReadByPatient']}")
assert read_msg_b["status"] == "READ", f"Expected READ, got {read_msg_b['status']}"
assert read_msg_b["isReadByPatient"] is True, "isReadByPatient must be True"
assert read_msg_b.get("readAt") is not None, "readAt timestamp must be recorded"
print("   -> STATE 3 VERIFIED: 2 BLUE TICKS (Patient read hospital instruction)")

# -------------------------------------------------------------
# FLOW C: PATIENT ACKNOWLEDGEMENT RECORD
# -------------------------------------------------------------
print("\n--- Testing Distinct Clinical Acknowledgement Record ---")
status, ack_resp = post(f"/api/healthcare/patient/messages/{msg_b_id}/acknowledge", {
    "note": "Understood, will bring record book and arrive 15 minutes early."
}, token=patient_token)
assert status == 200, f"Failed to acknowledge message: {ack_resp}"
ack_msg = ack_resp.get("item") if isinstance(ack_resp.get("item"), dict) else ack_resp.get("message", {})
ack_record = ack_resp.get("acknowledgement", {})
print(f"✓ Step 10: Patient formally acknowledged clinical instruction.")
print(f"   isAcknowledged: {ack_msg['isAcknowledged']} | acknowledgedAt: {ack_msg.get('acknowledgedAt')}")
print(f"   Acknowledgement Record ID: {ack_record.get('id')} | note: '{ack_record.get('note')}' | acknowledgedBy: {ack_record.get('acknowledgedByUserId')}")
assert ack_msg["isAcknowledged"] is True, "isAcknowledged must be True"
assert ack_msg.get("acknowledgedAt") is not None, "acknowledgedAt timestamp must be set"
assert ack_record.get("id") is not None, "Separate acknowledgement record must exist"
print("   -> DISTINCT ACKNOWLEDGEMENT VERIFIED: Preserved separately from read receipt")

# -------------------------------------------------------------
# FLOW D: SECURITY & PERMISSION BOUNDARIES
# -------------------------------------------------------------
print("\n--- Testing Security Enforcement ---")
# 11a: Sender cannot mark own message as read
status, err_resp = patch(f"/api/healthcare/patient/messages/{msg_a_id}/read", {}, token=patient_token)
print(f"✓ Step 11a: Patient attempted to mark their OWN outgoing message as read -> Status {status}")
assert status in (400, 403), f"Expected 400/403 when marking own message, got {status}"

# 11b: Hospital cannot mark own message as read
status, err_resp = patch(f"/api/hospital/messages/{msg_b_id}/read", {}, token=hospital_token)
print(f"✓ Step 11b: Hospital attempted to mark their OWN outgoing message as read -> Status {status}")
assert status in (400, 403), f"Expected 400/403 when marking own message, got {status}"

print("\n" + "=" * 70)
print("ALL WHATSAPP-STYLE TWO-WAY MESSAGING TESTS PASSED PERFECTLY!")
print("=" * 70)
