import urllib.request
import json

BASE = "http://localhost:8080/api"

def post(p, b, t=None):
    r = urllib.request.Request(f"{BASE}{p}", data=json.dumps(b).encode(), headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + t} if t else {})}, method="POST")
    return json.loads(urllib.request.urlopen(r).read().decode())

def get(p, t):
    r = urllib.request.Request(f"{BASE}{p}", headers={"Authorization": "Bearer " + t})
    return json.loads(urllib.request.urlopen(r).read().decode())

def patch(p, b, t=None):
    r = urllib.request.Request(f"{BASE}{p}", data=json.dumps(b).encode(), headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + t} if t else {})}, method="PATCH")
    return json.loads(urllib.request.urlopen(r).read().decode())

def main():
    print("--- 1. Authenticate Patient A (Priya Sharma) ---")
    priya_auth = post("/auth/demo-login", {"role": "returner"})
    priya_tok = priya_auth["token"]
    priya_id = priya_auth["user"]["id"]
    print("Patient ID:", priya_id)

    print("\n--- 2. Authenticate Hospital Administrator ---")
    hosp_auth = post("/auth/demo-login", {"role": "hospital"})
    hosp_tok = hosp_auth["token"]
    hosp_id = get("/hospital/profile", hosp_tok)["hospital"]["id"]
    print("Hospital Facility ID:", hosp_id)

    print("\n--- 3. Patient sends message ---")
    send_res = post(f"/healthcare/patient/messages/{hosp_id}", {"messageText": "Hello care team, need appointment confirmation for ultrasound."}, priya_tok)
    msg_id = send_res["item"]["id"]
    print("Message sent:", msg_id, "Status:", send_res["item"]["status"])

    print("\n--- 4. Hospital loads thread ---")
    msgs_before = get(f"/hospital/messages/{priya_id}", hosp_tok)
    target_msg = next(m for m in msgs_before["messages"] if m["id"] == msg_id)
    print("Hospital fetched msg status:", target_msg["status"], "deliveredAt:", target_msg["deliveredAt"])

    print("\n--- 5. Hospital marks as read ---")
    read_res = patch(f"/hospital/messages/{msg_id}/read", {}, hosp_tok)
    print("Hospital marked read:", read_res["item"]["status"], "isReadByHospital:", read_res["item"]["isReadByHospital"])

    print("\n--- 6. Hospital replies to Patient ---")
    reply_res = post(f"/hospital/messages/{priya_id}", {
        "messageText": "Hello Priya, Dr. Sunita Rao is available tomorrow at 10 AM. Please bring previous reports.",
        "replyToMessageId": msg_id
    }, hosp_tok)
    reply_id = reply_res["item"]["id"]
    print("Hospital sent reply:", reply_id, "replyTo:", reply_res["item"]["replyToMessageId"])

    print("\n--- 7. Patient loads messages ---")
    priya_msgs = get(f"/healthcare/patient/messages/{hosp_id}", priya_tok)
    matching_reply = next(m for m in priya_msgs["messages"] if m["id"] == reply_id)
    print("Patient received reply:", matching_reply["id"], "status:", matching_reply["status"], "deliveredAt:", matching_reply["deliveredAt"])

    print("\n--- 8. Patient marks reply as read ---")
    priya_read = patch(f"/healthcare/patient/messages/{reply_id}/read", {}, priya_tok)
    print("Patient marked read:", priya_read["item"]["status"], "isReadByPatient:", priya_read["item"]["isReadByPatient"], "readAt:", priya_read["item"]["readAt"])

    print("\n--- 9. Hospital checks read receipt (Blue Ticks) ---")
    hosp_check = get(f"/hospital/messages/{priya_id}", hosp_tok)
    hosp_reply_check = next(m for m in hosp_check["messages"] if m["id"] == reply_id)
    print("Hospital views reply status:", hosp_reply_check["status"], "isReadByPatient:", hosp_reply_check["isReadByPatient"], "readAt:", hosp_reply_check["readAt"])

    print("\n--- 10. Patient acknowledges hospital message ---")
    ack_res = post(f"/healthcare/patient/messages/{reply_id}/acknowledge", {"note": "Thank you, confirmed 10 AM visit with reports."}, priya_tok)
    print("Acknowledgement ID:", ack_res["acknowledgement"]["id"], "isAcknowledged:", ack_res["item"]["isAcknowledged"])

    print("\n--- 11. Hospital verifies acknowledgement in staff portal ---")
    hosp_acks = get("/hospital/messages/acknowledgements", hosp_tok)
    matching_ack = next((a for a in hosp_acks.get("acknowledgements", []) if a.get("messageId") == reply_id), None)
    print("Hospital found acknowledgement:", matching_ack is not None)
    if matching_ack:
        print("Acknowledgement details:", matching_ack)

    print("\n--- 12. Cross-patient security test: Patient B cannot access Patient A conversation ---")
    ananya_auth = post("/auth/demo-login", {"role": "returner", "journey": "pregnant"})
    ananya_tok = ananya_auth["token"]
    ananya_id = ananya_auth["user"]["id"]
    print("Patient B ID:", ananya_id)

    # Patient B fetches conversation with this hospital
    ananya_msgs = get(f"/healthcare/patient/messages/{hosp_id}", ananya_tok)
    ananya_msg_ids = [m["id"] for m in ananya_msgs.get("messages", [])]
    print(f"Patient B has {len(ananya_msg_ids)} messages.")
    assert msg_id not in ananya_msg_ids, f"SECURITY ERROR: Patient B can see Patient A's message {msg_id}!"
    assert reply_id not in ananya_msg_ids, f"SECURITY ERROR: Patient B can see Patient A's reply {reply_id}!"
    print("Patient data isolation verified: Patient B cannot see Patient A's messages!")

    # Patient B cannot mark Patient A's message as read
    try:
        hack_read = patch(f"/healthcare/patient/messages/{reply_id}/read", {}, ananya_tok)
        print("ERROR: Patient B was able to mark Patient A's message as read!", hack_read)
        sys.exit(1)
    except urllib.error.HTTPError as e:
        print(f"Patient B attempted mark read on Patient A's message -> Blocked with {e.code}")

    print("\n>>> ALL TEST SCENARIO STEPS SUCCEEDED! <<<")

if __name__ == "__main__":
    main()

