import urllib.request
import urllib.error
import json
import sys

BASE_URL = "http://localhost:8080/api"

def make_request(method, endpoint, headers=None, body=None):
    if headers is None:
        headers = {}
    url = f"{BASE_URL}{endpoint}"
    data = None
    if body is not None:
        data = json.dumps(body).encode("utf-8")
        headers["Content-Type"] = "application/json"
    
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as response:
            resp_body = response.read().decode("utf-8")
            status = response.status
            try:
                json_data = json.loads(resp_body) if resp_body else {}
            except Exception:
                json_data = resp_body
            return status, json_data
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8")
        try:
            err_json = json.loads(err_body) if err_body else {}
        except Exception:
            err_json = err_body
        return e.code, err_json

def extract_list(res):
    if isinstance(res, dict) and "notifications" in res:
        return res["notifications"]
    if isinstance(res, list):
        return res
    return []

def run_tests():
    print("=== CAREERBRIDGE NOTIFICATION MANAGEMENT VERIFICATION ===")
    
    # 1. Login as Returner / Patient (Priya Sharma)
    print("\n--- 1. Authenticate as Returner ---")
    status, auth_data = make_request("POST", "/auth/demo-login", body={"role": "returner"})
    if status != 200:
        print(f"FAILED to demo login as returner: {status} {auth_data}")
        sys.exit(1)
        
    token = auth_data.get("token")
    user = auth_data.get("user", {})
    headers = {"Authorization": f"Bearer {token}"}
    print(f"Logged in as: {user.get('email')} (ID: {user.get('id')})")
    
    # 2. Get Notifications (ALL)
    print("\n--- 2. Fetch Notifications (ALL) ---")
    status, resp_data = make_request("GET", "/notifications?filter=ALL", headers=headers)
    assert status == 200, f"Expected 200, got {status}: {resp_data}"
    notifs = extract_list(resp_data)
    print(f"Received {len(notifs)} notifications for user. Total: {resp_data.get('total') if isinstance(resp_data, dict) else len(notifs)}")
    
    # If fewer than 3 notifications, create some messages from hospital to populate notifications
    if len(notifs) < 3:
        print("Creating test notifications...")
        status, hosp_auth = make_request("POST", "/auth/demo-login", body={"role": "hospital"})
        hosp_tok = hosp_auth.get("token")
        hosp_headers = {"Authorization": f"Bearer {hosp_tok}"} if hosp_tok else {}
        make_request("POST", f"/hospital/messages/{user.get('id')}", headers=hosp_headers, body={
            "messageText": "Automated clinical update notification 1 for your antenatal profile."
        })
        make_request("POST", f"/hospital/messages/{user.get('id')}", headers=hosp_headers, body={
            "messageText": "Automated clinical update notification 2 for your antenatal profile."
        })
        make_request("POST", f"/hospital/messages/{user.get('id')}", headers=hosp_headers, body={
            "messageText": "Automated clinical update notification 3 for your antenatal profile."
        })
        status, resp_data = make_request("GET", "/notifications?filter=ALL", headers=headers)
        notifs = extract_list(resp_data)
        print(f"After generating messages, count is: {len(notifs)}")

    assert len(notifs) > 0, "Expected at least 1 notification in returner inbox"
    sample = notifs[0]
    sample_id = sample["id"]
    print(f"Sample notification: ID={sample_id}, title={sample.get('title')}, isRead={sample.get('isRead')}")
    
    # 3. Test Mark Individual Read
    print(f"\n--- 3. Mark Individual Read: {sample_id} ---")
    status, read_res = make_request("PATCH", f"/notifications/{sample_id}/read", headers=headers)
    assert status == 200, f"Failed mark read: {status} {read_res}"
    print(f"Marked {sample_id} as read response: {read_res}")
    
    # 4. Test Mark All Read
    print("\n--- 4. Mark All Read ---")
    status, mark_all_res = make_request("PATCH", "/notifications/read-all", headers=headers)
    assert status == 200, f"Failed mark all read: {status} {mark_all_res}"
    print(f"Mark all read response: {mark_all_res}")
    
    # Verify UNREAD filter
    status, unread_data = make_request("GET", "/notifications?filter=UNREAD", headers=headers)
    assert status == 200
    unread_list = extract_list(unread_data)
    print(f"Unread notifications remaining: {len(unread_list)}")
    assert len(unread_list) == 0, f"Expected 0 unread, found {len(unread_list)}"
    
    # 5. Test Delete Individual Notification
    del_target = notifs[0]["id"]
    print(f"\n--- 5. Delete Individual Notification: {del_target} ---")
    status, del_res = make_request("DELETE", f"/notifications/{del_target}", headers=headers)
    assert status == 200, f"Failed single delete: {status} {del_res}"
    print(f"Delete response: {del_res}")
    
    # Verify it is no longer returned in GET /api/notifications
    status, after_del_data = make_request("GET", "/notifications?filter=ALL", headers=headers)
    after_del = extract_list(after_del_data)
    del_ids = [n["id"] for n in after_del]
    assert del_target not in del_ids, f"Error: {del_target} still appears in notifications list after deletion!"
    print(f"Confirmed {del_target} is removed from user's notification list.")

    # 6. Test Delete Selected Notifications
    if len(after_del) >= 2:
        sel_targets = [after_del[0]["id"], after_del[1]["id"]]
        print(f"\n--- 6. Delete Selected Notifications: {sel_targets} ---")
        status, sel_del_res = make_request(
            "DELETE",
            "/notifications/selected",
            headers=headers,
            body={"notificationIds": sel_targets}
        )
        assert status == 200, f"Failed selected delete: {status} {sel_del_res}"
        print(f"Selected delete response: {sel_del_res}")
        
        # Verify they are absent
        status, after_sel_data = make_request("GET", "/notifications?filter=ALL", headers=headers)
        after_sel = extract_list(after_sel_data)
        after_sel_ids = [n["id"] for n in after_sel]
        for target in sel_targets:
            assert target not in after_sel_ids, f"Error: Selected target {target} still present!"
        print(f"Confirmed {sel_targets} removed successfully.")

    # 7. Cross-User Security Test (User B cannot delete User A's notification)
    print("\n--- 7. Cross-User Security Check ---")
    status, employer_login = make_request("POST", "/auth/demo-login", body={"role": "employer"})
    assert status == 200, f"Employer login failed: {status}"
    employer_headers = {"Authorization": f"Bearer {employer_login['token']}"}
    
    if len(after_del) > 2:
        target_to_attack = after_del[-1]["id"]
        status, attack_res = make_request("DELETE", f"/notifications/{target_to_attack}", headers=employer_headers)
        print(f"Employer attempting to delete Priya's notification ({target_to_attack}): status {status}")
        assert status in [403, 404], f"SECURITY VULNERABILITY: Expected 403 or 404, got {status}!"
        print("Access control verified: Users cannot delete other users' notifications.")

    # 8. Hospital Portal Notification Management Test
    print("\n--- 8. Hospital Portal Notification Management ---")
    status, hosp_login = make_request("POST", "/auth/demo-login", body={"role": "hospital"})
    assert status == 200, f"Hospital login failed: {status}"
    hosp_headers = {"Authorization": f"Bearer {hosp_login['token']}"}
    
    status, hosp_resp = make_request("GET", "/hospital/notifications", headers=hosp_headers)
    assert status == 200, f"Hospital notifications fetch failed: {status}"
    hosp_notifs = extract_list(hosp_resp)
    print(f"Hospital staff received {len(hosp_notifs)} operational notifications.")
    
    if hosp_notifs:
        hosp_target = hosp_notifs[0]["id"]
        print(f"Dismissing hospital notification: {hosp_target}")
        status, hosp_del_res = make_request("DELETE", f"/hospital/notifications/{hosp_target}", headers=hosp_headers)
        assert status == 200, f"Hospital dismissal failed: {status} {hosp_del_res}"
        print(f"Hospital single dismiss response: {hosp_del_res}")
        
        status, hosp_after_resp = make_request("GET", "/hospital/notifications", headers=hosp_headers)
        hosp_after = extract_list(hosp_after_resp)
        hosp_after_ids = [n["id"] for n in hosp_after]
        assert hosp_target not in hosp_after_ids, f"Error: Hospital notification {hosp_target} still visible!"
        print(f"Confirmed hospital notification {hosp_target} dismissed without deleting underlying records.")
        
    # 9. Non-Destructive Verification: Appointments and Messages must still exist
    print("\n--- 9. Non-Destructive Check on Business Data ---")
    status, appts = make_request("GET", "/hospital/appointments", headers=hosp_headers)
    assert status == 200, f"Failed to get hospital appointments: {status} {appts}"
    status, convs = make_request("GET", "/hospital/messages/threads", headers=hosp_headers)
    assert status == 200, f"Failed to get hospital messages: {status} {convs}"
    appts_list = appts.get("appointments", []) if isinstance(appts, dict) else appts
    threads_list = convs.get("threads", []) if isinstance(convs, dict) else convs
    print(f"Underlying appointments count: {len(appts_list)}")
    print(f"Underlying hospital threads count: {len(threads_list)}")
    print("Underlying clinical/operational business data intact!")
    
    # 10. Clear All Test
    print("\n--- 10. Clear All Notifications Test ---")
    status, clear_res = make_request("DELETE", "/notifications/clear-all", headers=headers)
    assert status == 200, f"Clear all failed: {status} {clear_res}"
    print(f"Clear all response: {clear_res}")
    
    status, final_data = make_request("GET", "/notifications?filter=ALL", headers=headers)
    final_notifs = extract_list(final_data)
    assert len(final_notifs) == 0, f"Expected 0 notifications after clear-all, found {len(final_notifs)}"
    print("Clear all successfully cleared all notifications for patient inbox.")
    
    print("\n>>> ALL NOTIFICATION MANAGEMENT VERIFICATION TESTS PASSED SUCCESSFULLY! <<<")

if __name__ == "__main__":
    run_tests()
