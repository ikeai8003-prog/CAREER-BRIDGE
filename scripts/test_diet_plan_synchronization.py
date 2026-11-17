import urllib.request
import urllib.error
import json
import sys
import uuid
import datetime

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
    print("\n" + "=" * 75)
    print(f"  {title}")
    print("=" * 75)

def assert_true(cond, msg):
    if not cond:
        print(f" [FAIL] {msg}")
        sys.exit(1)
    print(f" [PASS] {msg}")

def test_diet_plan_synchronization():
    print_header("Step 1: Patient A & Patient B Registration")
    suffix_a = str(uuid.uuid4())[:8]
    patient_a_email = f"ananya.{suffix_a}@example.com"
    patient_password = "Password123!"
    patient_a_name = f"Ananya Sharma {suffix_a}"

    reg_payload_a = {
        "fullName": patient_a_name,
        "email": patient_a_email,
        "password": patient_password,
        "phone": "+91 98765 11111",
        "dateOfBirth": "1995-04-12",
        "role": "RETURNER",
        "lifeSituation": "PREGNANT",
        "pregnancyStage": "Second Trimester",
        "expectedDeliveryDate": "2026-10-15",
        "emergencyContactName": "Vikram Sharma",
        "emergencyContactPhone": "+91 98765 22222",
        "emergencyContactRelation": "Spouse"
    }

    status, resp = make_req("POST", "/auth/register", body=reg_payload_a)
    assert_true(status in (200, 201), f"Patient A registration returned {status}")
    token_a = resp.get("token")
    user_a_id = resp.get("user", {}).get("id")
    assert_true(bool(token_a), f"Patient A received valid auth token: {token_a[:15]}...")
    headers_a = {"Authorization": f"Bearer {token_a}"}

    # Register Patient B (for patient-isolation testing)
    suffix_b = str(uuid.uuid4())[:8]
    patient_b_email = f"kavya.{suffix_b}@example.com"
    patient_b_name = f"Kavya Nair {suffix_b}"
    reg_payload_b = {
        "fullName": patient_b_name,
        "email": patient_b_email,
        "password": patient_password,
        "phone": "+91 98765 33333",
        "dateOfBirth": "1994-08-20",
        "role": "RETURNER",
        "lifeSituation": "PREGNANT",
        "pregnancyStage": "First Trimester",
        "expectedDeliveryDate": "2026-12-01"
    }
    status, resp = make_req("POST", "/auth/register", body=reg_payload_b)
    assert_true(status in (200, 201), f"Patient B registration returned {status}")
    token_b = resp.get("token")
    headers_b = {"Authorization": f"Bearer {token_b}"}

    print_header("Step 2: Hospital A & Hospital B Authentication")
    # Hospital A Login via demo-login (Apollo Cradle)
    status, resp = make_req("POST", "/auth/demo-login", body={"role": "HOSPITAL"})
    assert_true(status == 200, f"Hospital A staff demo-login returned {status}")
    token_hosp_a = resp.get("token")
    headers_hosp_a = {"Authorization": f"Bearer {token_hosp_a}"}

    # Fetch facilities to get facility ID of Hospital A and Hospital B
    status, fac_resp = make_req("GET", "/healthcare/facilities", headers=headers_a)
    assert_true(status == 200, f"GET facilities returned {status}")
    facilities = fac_resp.get("facilities", [])
    assert_true(len(facilities) >= 2, f"At least 2 facilities found (got {len(facilities)})")
    hosp_a = facilities[0]
    hosp_b = facilities[1]
    hosp_a_facility_id = hosp_a["id"]
    hosp_a_name = hosp_a["name"]
    hosp_b_facility_id = hosp_b["id"]
    hosp_b_name = hosp_b["name"]
    print(f"Hospital A: {hosp_a_name} (ID: {hosp_a_facility_id})")
    print(f"Hospital B: {hosp_b_name} (ID: {hosp_b_facility_id})")

    # Hospital B Login via hospital login (Dr. Sunita Rao at Fortis La Femme)
    status, resp = make_req("POST", "/hospital/login", body={
        "username": "dr.sunita.rao@fortislafemme.example.com",
        "password": "Password123!"
    })
    assert_true(status == 200, f"Hospital B staff login returned {status}")
    token_hosp_b = resp.get("token")
    headers_hosp_b = {"Authorization": f"Bearer {token_hosp_b}"}

    print_header("Step 3: Patient A Onboarding & Approval with Hospital A")
    # Patient A submits registration to Hospital A
    status, resp = make_req("POST", "/healthcare/register-hospital", headers=headers_a, body={
        "hospitalId": hosp_a_facility_id,
        "notes": "Requesting maternity onboarding with Dr. Sunita Rao"
    })
    assert_true(status == 200, f"Patient A hospital registration request returned {status}")

    # Hospital A approves Patient A
    status, resp = make_req("POST", f"/hospital/registration-requests/{user_a_id}/approve", headers=headers_hosp_a, body={
        "doctorName": "Dr. Sunita Rao",
        "notes": "Approved for full prenatal care and diet management"
    })
    assert_true(status == 200, f"Hospital A approval returned {status}")
    assert_true(resp.get("status") == "APPROVED", "Registration status is APPROVED")

    print_header("Step 4: Check Patient A Diet Plan BEFORE Prescription (Empty State)")
    status, resp = make_req("GET", "/healthcare/patient/diet-plan", headers=headers_a)
    assert_true(status == 200, f"GET /healthcare/patient/diet-plan returned {status}")
    assert_true(resp.get("activeDietPlan") is None or resp.get("hasPrescription") is False, 
                "Empty state verified: No active custom diet plan yet")
    print(f"Empty state response verified: hasPrescription={resp.get('hasPrescription')}, activeDietPlan={resp.get('activeDietPlan')}")

    print_header("Step 5: Hospital A Prescribes Comprehensive Diet Plan for Patient A")
    effective_dt = (datetime.date.today() + datetime.timedelta(days=1)).isoformat()
    plan_payload = {
        "patientUserId": user_a_id,
        "planTitle": "Iron & Protein Rich Trimester 2 Clinical Plan",
        "trimesterFocus": "Second Trimester",
        "dailyCaloriesTarget": 2350,
        "hydrationGoalMl": 2900,
        "effectiveDate": effective_dt,
        "recommendations": "Sprouted ragi, steamed spinach, soaked almonds, pomegranate, curd, tender coconut water",
        "restrictions": "Unpasteurized cheeses, raw papaya, excess caffeine, high mercury fish, processed sugar",
        "meals": [
            {"slot": "Breakfast", "time": "08:30 AM", "items": "Ragi malt porridge with milk, 1 boiled egg / paneer, 5 soaked almonds"},
            {"slot": "Morning Snacks", "time": "11:00 AM", "items": "Roasted makhana and 1 glass fresh coconut water"},
            {"slot": "Lunch", "time": "01:00 PM", "items": "Brown rice with palak dal, 1 cup curd, cucumber and carrot salad"},
            {"slot": "Evening Snacks", "time": "05:00 PM", "items": "Fresh pomegranate pearls with roasted pumpkin seeds"},
            {"slot": "Dinner", "time": "08:00 PM", "items": "Moong dal khichdi with 1 tsp cow ghee and steamed greens"}
        ],
        "notes": "Take iron supplement with fresh lime water 1 hour after lunch. Walk 15 minutes after dinner."
    }

    status, resp = make_req("POST", "/hospital/diet-plans", headers=headers_hosp_a, body=plan_payload)
    assert_true(status in (200, 201), f"Hospital A create diet plan returned {status}")
    created_plan = resp.get("dietPlan")
    assert_true(bool(created_plan and created_plan.get("id")), "Diet plan created successfully with ID")
    diet_plan_id = created_plan["id"]
    print(f"Prescribed Diet Plan ID: {diet_plan_id}")
    assert_true(created_plan.get("planTitle") == plan_payload["planTitle"], "Plan title matches")
    assert_true(created_plan.get("dailyCaloriesTarget") == 2350, "Calorie target matches 2350")
    assert_true(created_plan.get("hydrationGoalMl") == 2900, "Hydration goal matches 2900")
    assert_true(created_plan.get("effectiveDate") == effective_dt, f"Effective date matches {effective_dt}")
    assert_true(len(created_plan.get("meals", [])) == 5, "5 daily meal slots stored successfully")

    print_header("Step 6: Patient A Fetches Prescribed Diet Plan (Synchronization Check)")
    status, resp = make_req("GET", "/healthcare/patient/diet-plan", headers=headers_a)
    assert_true(status == 200, f"Patient A GET /diet-plan returned {status}")
    assert_true(resp.get("hasPrescription") is True, "hasPrescription is True")
    active_plan = resp.get("activeDietPlan")
    assert_true(bool(active_plan), "activeDietPlan is not null")
    assert_true(active_plan.get("id") == diet_plan_id, f"Plan ID matches {diet_plan_id}")
    assert_true(active_plan.get("hospitalName") == hosp_a_name, f"Hospital name matches {hosp_a_name}")
    assert_true(bool(active_plan.get("createdByName")), f"Doctor/author name is present: {active_plan.get('createdByName')}")
    assert_true(active_plan.get("dailyCaloriesTarget") == 2350, "Daily calories target matches 2350")
    assert_true(active_plan.get("hydrationGoalMl") == 2900, "Hydration goal matches 2900 ml")
    assert_true(active_plan.get("effectiveDate") == effective_dt, f"Effective date matches {effective_dt}")
    assert_true("Sprouted ragi" in active_plan.get("recommendations", ""), "Recommendations match")
    assert_true("raw papaya" in active_plan.get("restrictions", "").lower(), "Restrictions match")
    assert_true(len(active_plan.get("meals", [])) == 5, "All 5 meal slots retrieved on patient side")
    assert_true(bool(active_plan.get("createdAt")), f"Creation timestamp present: {active_plan.get('createdAt')}")
    assert_true(bool(active_plan.get("updatedAt")), f"Updated timestamp present: {active_plan.get('updatedAt')}")
    print("Patient Nutrition & Wellness page successfully synchronized with doctor's prescription!")

    print_header("Step 7: Hospital A Updates Existing Diet Plan")
    update_payload = {
        "planTitle": "Iron & Protein Rich Trimester 2 Clinical Plan (Updated)",
        "dailyCaloriesTarget": 2450,
        "hydrationGoalMl": 3100,
        "effectiveDate": effective_dt,
        "recommendations": "Sprouted moong, methi roti, soaked almonds, pomegranate, buttermilk",
        "restrictions": "Unpasteurized cheeses, raw papaya, excess caffeine, high mercury fish",
        "meals": [
            {"slot": "Breakfast", "time": "08:30 AM", "items": "Sprouted moong chilla with fresh mint chutney & 5 almonds"},
            {"slot": "Morning Snacks", "time": "11:00 AM", "items": "Roasted makhana and 1 glass fresh coconut water"},
            {"slot": "Lunch", "time": "01:00 PM", "items": "2 jowar rotis with methi paneer, palak dal and buttermilk"},
            {"slot": "Evening Snacks", "time": "05:00 PM", "items": "Fresh pomegranate pearls and roasted flax seeds"},
            {"slot": "Dinner", "time": "08:00 PM", "items": "Vegetable oats khichdi with ghee and steamed greens"}
        ],
        "notes": "Updated: Take calcium tablet after dinner and iron tablet after lunch. Never take both together."
    }

    status, resp = make_req("PUT", f"/hospital/diet-plans/{diet_plan_id}", headers=headers_hosp_a, body=update_payload)
    assert_true(status == 200, f"Hospital A update diet plan returned {status}")
    updated_plan = resp.get("dietPlan")
    assert_true(updated_plan.get("dailyCaloriesTarget") == 2450, "Updated calories is 2450")
    assert_true(updated_plan.get("hydrationGoalMl") == 3100, "Updated hydration is 3100")
    assert_true("moong chilla" in updated_plan.get("meals", [])[0].get("items", ""), "Updated breakfast matches")

    print_header("Step 8: Patient A Refreshes Page & Verifies Updated Plan Synchronized")
    status, resp = make_req("GET", "/healthcare/patient/diet-plan", headers=headers_a)
    assert_true(status == 200, f"Patient A GET /diet-plan returned {status}")
    active_updated = resp.get("activeDietPlan")
    assert_true(active_updated.get("dailyCaloriesTarget") == 2450, "Synchronized new calories: 2450")
    assert_true(active_updated.get("hydrationGoalMl") == 3100, "Synchronized new hydration: 3100")
    assert_true("moong chilla" in active_updated.get("meals", [])[0].get("items", ""), 
                "Synchronized updated breakfast: Sprouted moong chilla")
    assert_true("Never take both together" in active_updated.get("notes", ""), "Synchronized updated doctor notes")
    print("Patient-side live update synchronization verified!")

    print_header("Step 9: Patient-to-Patient Isolation Verification")
    # Patient B attempts to directly access Patient A's diet plan by ID
    status, resp = make_req("GET", f"/healthcare/patient/diet-plans/{diet_plan_id}", headers=headers_b)
    assert_true(status == 403, f"Patient B accessing Patient A's plan returned {status} (Expected 403 Forbidden)")
    print("Patient B is strictly blocked from viewing Patient A's diet plan!")

    # Patient B's own diet plan is empty (not assigned/prescribed)
    status, resp = make_req("GET", "/healthcare/patient/diet-plan", headers=headers_b)
    assert_true(status == 200, f"Patient B GET /diet-plan returned {status}")
    assert_true(resp.get("hasPrescription") is False, "Patient B has no prescription (Isolation intact)")

    print_header("Step 10: Hospital-to-Hospital Isolation Verification")
    # Hospital B attempts to view Patient A's diet plan
    status, resp = make_req("GET", f"/hospital/diet-plans/{diet_plan_id}", headers=headers_hosp_b)
    assert_true(status == 403, f"Hospital B viewing Patient A's plan returned {status} (Expected 403 Forbidden)")
    print("Hospital B is strictly blocked from viewing Hospital A's diet plan!")

    # Hospital B attempts to modify Patient A's diet plan
    status, resp = make_req("PUT", f"/hospital/diet-plans/{diet_plan_id}", headers=headers_hosp_b, body={
        "planTitle": "Malicious Unauthorized Edit"
    })
    assert_true(status == 403, f"Hospital B modifying Patient A's plan returned {status} (Expected 403 Forbidden)")
    print("Hospital B is strictly blocked from updating Hospital A's diet plan!")

    # Hospital B attempts to create a diet plan for Patient A (assigned to Hospital A)
    status, resp = make_req("POST", "/hospital/diet-plans", headers=headers_hosp_b, body={
        "patientUserId": user_a_id,
        "planTitle": "Unauthorized Plan from Hospital B"
    })
    assert_true(status == 403, f"Hospital B creating plan for Patient A returned {status} (Expected 403 Forbidden)")
    print("Hospital B cannot prescribe diet plans for Patient A (One Patient One Hospital Isolation enforced)!")

    print("\n" + "=" * 75)
    print(" ALL 10 TESTS PASSED: Hospital Diet Plan Synchronization & Isolation Verified!")
    print("=" * 75)

if __name__ == "__main__":
    test_diet_plan_synchronization()
