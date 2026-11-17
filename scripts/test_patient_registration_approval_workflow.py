import urllib.request
import urllib.error
import json
import sys
import uuid

BASE_URL = "http://localhost:8080/api"

def make_req(method, endpoint, headers=None, body=None):
    if headers is None:
        headers = {}
    url = f"{BASE_URL}{endpoint}"
    data = None
    if body is not None:
        data = json.dumps(body).encode("utf-8")
        headers["Content-Type"] = "application/json"
    
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            content = resp.read().decode("utf-8")
            status = resp.status
            try:
                parsed = json.loads(content) if content else {}
            except Exception:
                parsed = content
            return status, parsed
    except urllib.error.HTTPError as e:
        content = e.read().decode("utf-8")
        try:
            parsed = json.loads(content) if content else {}
        except Exception:
            parsed = content
        return e.code, parsed

def print_header(title):
    print("\n" + "=" * 70)
    print(f"  {title}")
    print("=" * 70)

def assert_true(cond, msg):
    if not cond:
        print(f" [FAIL] {msg}")
        sys.exit(1)
    print(f" [PASS] {msg}")

def test_workflow():
    print_header("Step 1: Patient Account Registration on CareerBridge")
    unique_suffix = str(uuid.uuid4())[:8]
    patient_email = f"pooja.{unique_suffix}@example.com"
    patient_password = "Password123!"
    patient_name = f"Pooja Hegde {unique_suffix}"
    patient_phone = "+91 98765 43210"

    reg_payload = {
        "fullName": patient_name,
        "email": patient_email,
        "password": patient_password,
        "phone": patient_phone,
        "dateOfBirth": "1996-05-15",
        "role": "RETURNER",
        "lifeSituation": "PREGNANT",
        "pregnancyStage": "Second Trimester",
        "expectedDeliveryDate": "2026-09-30",
        "emergencyContactName": "Rajesh Hegde",
        "emergencyContactPhone": "+91 98765 00000",
        "emergencyContactRelation": "Spouse",
        "skills": "Marketing, Communications"
    }

    code, reg_data = make_req("POST", "/auth/register", body=reg_payload)
    assert_true(code in [200, 201], f"Register patient account (status {code})")
    patient_token = reg_data.get("token")
    patient_user_id = reg_data.get("user", {}).get("id")
    assert_true(bool(patient_token), "Patient JWT token received")
    assert_true(bool(patient_user_id), f"Patient user ID: {patient_user_id}")

    patient_headers = {"Authorization": f"Bearer {patient_token}"}

    print_header("Step 2: Patient Initial Status & Healthcare Restrictions (UNREGISTERED)")
    code, status_data = make_req("GET", "/healthcare/status", headers=patient_headers)
    assert_true(code == 200, "Get initial healthcare status")
    patient_dto = status_data.get("patient", {})
    reg_status = patient_dto.get("hospitalRegistrationStatus")
    assert_true(reg_status == "UNREGISTERED", f"Initial registration status is UNREGISTERED (actual: {reg_status})")
    assert_true(patient_dto.get("assignedHospitalId") is None, "assignedHospitalId is None")
    assert_true(patient_dto.get("hospitalUhid") is None, "hospitalUhid is None")
    assert_true(patient_dto.get("assignedDoctorName") is None, "assignedDoctorName is None")

    # Fetch facilities
    code, facs_data = make_req("GET", "/healthcare/facilities")
    assert_true(code == 200, "Fetch healthcare facilities")
    facilities = facs_data.get("facilities", [])
    assert_true(len(facilities) >= 2, f"At least 2 facilities found in MySQL (found: {len(facilities)})")
    hosp_a = facilities[0]
    hosp_b = facilities[1]
    hosp_a_id = hosp_a["id"]
    hosp_b_id = hosp_b["id"]
    print(f"Hospital A: {hosp_a['name']} ({hosp_a_id})")
    print(f"Hospital B: {hosp_b['name']} ({hosp_b_id})")

    # Restriction 1: Appointment booking blocked
    code, _ = make_req(
        "POST",
        "/healthcare/patient/appointments",
        headers=patient_headers,
        body={
            "hospitalId": hosp_a_id,
            "appointmentDate": "2026-11-20",
            "appointmentTime": "10:30 AM",
            "visitType": "ANTENATAL_CHECKUP",
            "purpose": "Routine Checkup"
        }
    )
    assert_true(code == 403, f"Booking appointment blocked when unregistered (status: {code})")

    # Restriction 2: Messaging blocked
    code, _ = make_req(
        "POST",
        f"/healthcare/patient/messages/{hosp_a_id}",
        headers=patient_headers,
        body={"messageText": "Hello doctor"}
    )
    assert_true(code == 403, f"Sending message blocked when unregistered (status: {code})")

    # Restriction 3: Hospital medications empty
    code, meds_data = make_req("GET", "/healthcare/patient/hospital-medications", headers=patient_headers)
    assert_true(code == 200 and len(meds_data.get("medications", [])) == 0, "Hospital medications empty")

    # Restriction 4: Hospital diet plans empty
    code, diet_data = make_req("GET", "/healthcare/patient/hospital-diet-plans", headers=patient_headers)
    assert_true(code == 200 and len(diet_data.get("dietPlans", [])) == 0, "Hospital diet plans empty")

    print_header("Step 3: Patient Submits Hospital Registration Request to Hospital A")
    code, reg_body = make_req(
        "POST",
        "/healthcare/register-hospital",
        headers=patient_headers,
        body={
            "hospitalId": hosp_a_id,
            "notes": "First pregnancy trimester consultation and ultrasound scan"
        }
    )
    assert_true(code == 200, f"Submit hospital registration (status: {code})")
    assert_true(reg_body.get("status") == "PENDING_APPROVAL", f"Response status is PENDING_APPROVAL (actual: {reg_body.get('status')})")

    code, status_pending = make_req("GET", "/healthcare/status", headers=patient_headers)
    patient_pending = status_pending.get("patient", {})
    assert_true(patient_pending.get("hospitalRegistrationStatus") == "PENDING_APPROVAL", "Patient status is PENDING_APPROVAL")
    assert_true(patient_pending.get("assignedHospitalId") == hosp_a_id, f"Assigned hospital ID is {hosp_a_id}")
    assert_true(patient_pending.get("hospitalUhid") is None, "UHID is masked/null prior to hospital verification")
    assert_true(patient_pending.get("assignedDoctorName") is None, "Doctor is masked/null prior to hospital verification")

    print_header("Step 4: Strict Restrictions While Registration is PENDING_APPROVAL")
    # Booking appointment must be 403 Forbidden
    code, _ = make_req(
        "POST",
        "/healthcare/patient/appointments",
        headers=patient_headers,
        body={
            "hospitalId": hosp_a_id,
            "appointmentDate": "2026-11-20",
            "appointmentTime": "10:30 AM",
            "visitType": "ANTENATAL_CHECKUP"
        }
    )
    assert_true(code == 403, f"Booking appointment blocked while PENDING_APPROVAL (status: {code})")

    # Messaging must be 403 Forbidden
    code, _ = make_req(
        "POST",
        f"/healthcare/patient/messages/{hosp_a_id}",
        headers=patient_headers,
        body={"messageText": "Is doctor available?"}
    )
    assert_true(code == 403, f"Messaging blocked while PENDING_APPROVAL (status: {code})")

    # Registering with Hospital B must be 409 Conflict
    code, _ = make_req(
        "POST",
        "/healthcare/register-hospital",
        headers=patient_headers,
        body={"hospitalId": hosp_b_id}
    )
    assert_true(code == 409, f"Attempting duplicate registration with Hospital B returns 409 Conflict (status: {code})")

    print_header("Step 5: Hospital A Staff Reviews Registration Requests")
    code, hosp_login = make_req(
        "POST",
        "/auth/demo-login",
        body={"role": "HOSPITAL"}
    )
    assert_true(code == 200, "Hospital A staff login")
    hosp_a_token = hosp_login.get("token")
    hosp_a_headers = {"Authorization": f"Bearer {hosp_a_token}"}

    # Fetch registration requests
    code, requests_data = make_req("GET", "/hospital/registration-requests", headers=hosp_a_headers)
    assert_true(code == 200, f"Fetch registration requests (status: {code})")
    req_list = requests_data.get("requests", [])
    matching_req = next((r for r in req_list if r.get("patientUserId") == patient_user_id), None)
    assert_true(matching_req is not None, f"Patient request found in Hospital A pending list (total requests: {len(req_list)})")
    assert_true(matching_req.get("fullName") == patient_name, f"Request full name matches: {patient_name}")
    assert_true(matching_req.get("email") == patient_email, f"Request email matches: {patient_email}")

    print_header("Step 6: Hospital A Approves Patient Registration")
    code, approve_data = make_req(
        "POST",
        f"/hospital/registration-requests/{patient_user_id}/approve",
        headers=hosp_a_headers,
        body={"doctorName": "Dr. Ananya Sharma", "notes": "Approved after clinical verification"}
    )
    assert_true(code == 200, f"Hospital approves registration (status: {code})")
    assert_true(approve_data.get("status") == "APPROVED", f"Status is APPROVED in response: {approve_data.get('status')}")
    assigned_uhid = approve_data.get("hospitalUhid")
    assert_true(bool(assigned_uhid), f"Official UHID assigned: {assigned_uhid}")
    assigned_doctor = approve_data.get("assignedDoctorName")
    assert_true(bool(assigned_doctor), f"Assigned doctor: {assigned_doctor}")

    print_header("Step 7: Post-Approval Patient Verification")
    code, status_approved = make_req("GET", "/healthcare/status", headers=patient_headers)
    assert_true(code == 200, "Get post-approval healthcare status")
    patient_approved = status_approved.get("patient", {})
    assert_true(patient_approved.get("hospitalRegistrationStatus") == "APPROVED", f"Patient status is APPROVED: {patient_approved.get('hospitalRegistrationStatus')}")
    assert_true(patient_approved.get("hospitalUhid") == assigned_uhid, f"UHID visible to patient: {assigned_uhid}")
    assert_true(patient_approved.get("assignedDoctorName") == assigned_doctor, f"Doctor visible to patient: {assigned_doctor}")

    # Verify notification received
    code, notif_data = make_req("GET", "/healthcare/notifications", headers=patient_headers)
    assert_true(code == 200, "Fetch patient notifications")
    notifs = notif_data.get("notifications", [])
    has_approval_notif = any("approved" in n.get("message", "").lower() or "approval" in n.get("title", "").lower() for n in notifs)
    assert_true(has_approval_notif, "Patient received registration approval notification")

    print_header("Step 8: Patient Books Appointment with Hospital A Doctor")
    # Patient retrieves slots
    code, slots_data = make_req(
        "GET",
        f"/healthcare/facilities/{hosp_a_id}/slots?date=2026-11-25",
        headers=patient_headers
    )
    assert_true(code == 200, "Fetch slots for Hospital A")
    slots = slots_data.get("slots", [])
    avail_slot = next((s["time"] for s in slots if s.get("available")), "10:30 AM")

    code, book_data = make_req(
        "POST",
        "/healthcare/patient/appointments",
        headers=patient_headers,
        body={
            "hospitalId": hosp_a_id,
            "doctorName": assigned_doctor,
            "appointmentDate": "2026-11-25",
            "appointmentTime": avail_slot,
            "visitType": "ANTENATAL_CHECKUP",
            "purpose": "First Official Antenatal Consultation"
        }
    )
    assert_true(code == 201, f"Appointment successfully booked (status: {code})")
    appt_data = book_data.get("appointment", {})
    created_appt_id = appt_data.get("id")
    assert_true(bool(created_appt_id), f"Created appointment ID: {created_appt_id}")
    assert_true(appt_data.get("hospitalName") == hosp_a["name"], f"Hospital name matches: {appt_data.get('hospitalName')}")

    print_header("Step 9: Appointment Visible in Patient & Hospital Dashboards")
    code, patient_appts_data = make_req("GET", "/healthcare/patient/appointments", headers=patient_headers)
    assert_true(code == 200, "Fetch patient appointments")
    patient_appts = patient_appts_data.get("appointments", [])
    assert_true(any(a.get("id") == created_appt_id for a in patient_appts), "Booked appointment appears in patient's appointment list")

    code, hosp_appts_data = make_req("GET", "/hospital/appointments?date=2026-11-25", headers=hosp_a_headers)
    assert_true(code == 200, "Fetch hospital appointments")
    hosp_appts = hosp_appts_data.get("appointments", [])
    assert_true(any(a.get("id") == created_appt_id for a in hosp_appts), "Booked appointment appears in Hospital A's appointments list")

    print_header("Step 10: Patient Sends Clinical Message to Hospital A")
    code, msg_send_data = make_req(
        "POST",
        f"/healthcare/patient/messages/{hosp_a_id}",
        headers=patient_headers,
        body={"messageText": "Hello doctor, I have booked my antenatal consultation for Nov 25. Please let me know if fasting is required."}
    )
    assert_true(code == 201, f"Message sent to Hospital A (status: {code})")
    msg_item = msg_send_data.get("item", {})
    assert_true(msg_item.get("status") == "SENT", f"Message status is SENT: {msg_item.get('status')}")

    # Hospital retrieves messages
    code, hosp_msgs_data = make_req("GET", f"/hospital/messages/{patient_user_id}", headers=hosp_a_headers)
    assert_true(code == 200, "Hospital retrieves messages")
    hosp_msgs = hosp_msgs_data.get("messages", [])
    assert_true(any(m.get("messageText", "").startswith("Hello doctor, I have booked") for m in hosp_msgs), "Hospital received message from patient")

    print_header("Step 11: Hospital A Adds Prescription & Diet Plan")
    code, med_data = make_req(
        "POST",
        "/hospital/medications",
        headers=hosp_a_headers,
        body={
            "patientUserId": patient_user_id,
            "medicationName": "Prenatal Multivitamin & DHA",
            "dosage": "1 Capsule",
            "frequency": "Once Daily",
            "timingSlot": "AFTER_BREAKFAST",
            "startDate": "2026-11-20",
            "endDate": "2026-12-31",
            "instructions": "Take daily with a meal."
        }
    )
    assert_true(code == 201, f"Hospital creates medication plan (status: {code})")

    code, diet_data = make_req(
        "POST",
        "/hospital/diet-plans",
        headers=hosp_a_headers,
        body={
            "patientUserId": patient_user_id,
            "planTitle": "Trimester 2 Iron & Calcium Enriched Plan",
            "trimesterFocus": "SECOND_TRIMESTER",
            "dailyCaloriesTarget": 2200,
            "hydrationGoalMl": 3000,
            "restrictions": "Avoid raw papaya, excess caffeine",
            "notes": "Focus on leafy greens and lentils"
        }
    )
    assert_true(code == 201, f"Hospital creates diet plan (status: {code})")

    # Patient verifies reception of medication and diet plan
    code, patient_meds_data = make_req("GET", "/healthcare/patient/hospital-medications", headers=patient_headers)
    assert_true(code == 200, "Patient fetches hospital medications")
    p_meds = patient_meds_data.get("medications", [])
    assert_true(any("Prenatal Multivitamin" in m.get("medicationName", "") for m in p_meds), f"Patient sees prescribed medication (found {len(p_meds)})")

    code, patient_diet_data = make_req("GET", "/healthcare/patient/hospital-diet-plans", headers=patient_headers)
    assert_true(code == 200, "Patient fetches hospital diet plans")
    p_diets = patient_diet_data.get("dietPlans", [])
    assert_true(any("Trimester 2 Iron" in d.get("planTitle", "") for d in p_diets), f"Patient sees prescribed diet plan (found {len(p_diets)})")

    print_header("Step 12: Hospital B Isolation & Security Controls")
    # Authenticate Dr. Sunita Rao at Fortis La Femme (Hospital B)
    code, hosp_b_login = make_req(
        "POST",
        "/hospital/login",
        body={
            "username": "dr.sunita.rao@fortislafemme.example.com",
            "password": "Password123!"
        }
    )
    assert_true(code == 200, f"Hospital B staff authenticated (status: {code})")
    hosp_b_token = hosp_b_login.get("token")
    hosp_b_headers = {"Authorization": f"Bearer {hosp_b_token}"}

    # Hospital B tries to get details for Hospital A's patient
    code, _ = make_req(
        "GET",
        f"/hospital/patients/{patient_user_id}",
        headers=hosp_b_headers
    )
    assert_true(code == 403, f"Hospital B blocked from viewing Hospital A's patient (status: {code})")

    # Hospital B tries to prescribe medication for Hospital A's patient
    code, _ = make_req(
        "POST",
        "/hospital/medications",
        headers=hosp_b_headers,
        body={
            "patientUserId": patient_user_id,
            "medicationName": "Unauthorized Drug",
            "dosage": "100mg",
            "frequency": "Once Daily"
        }
    )
    assert_true(code == 403, f"Hospital B blocked from prescribing for Hospital A's patient (status: {code})")

    print_header("Step 13: Patient Blocked from Communicating with Hospital B")
    code, _ = make_req(
        "POST",
        f"/healthcare/patient/messages/{hosp_b_id}",
        headers=patient_headers,
        body={"messageText": "Hello Hospital B"}
    )
    assert_true(code == 403, f"Patient blocked from messaging non-assigned Hospital B (status: {code})")

    print_header("ALL 13 WORKFLOW VERIFICATION STEPS PASSED SUCCESSFULLY!")

if __name__ == "__main__":
    test_workflow()
