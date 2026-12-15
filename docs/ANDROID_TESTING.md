# CareerBridge Android test checklist

## 1. Build and install
1. On the PC: `.\scripts\start-demo.ps1` (backend must be running).
2. Phone and PC on the **same Wi-Fi**. Check `client/.env.android` has your PC's IP (e.g. `http://192.168.1.19:8080`).
   Emulator: use `http://10.0.2.2:8080`.
3. `cd client` → `npm run build:android`.
4. Android Studio → **Open** `client/android` → Run ▶ on your phone (USB debugging on).
5. If the app can't reach the server: allow port 8080 in Windows Firewall (admin terminal):
   `netsh advfirewall firewall add rule name="CareerBridge 8080" dir=in action=allow protocol=TCP localport=8080`

### Important: Windows Firewall
Testing on the emulator showed that Windows Firewall blocks the PC's Wi-Fi address (`192.168.1.19:8080`) from other
devices, while the emulator's host alias works. **A real phone needs the firewall rule** (admin terminal, once):
`netsh advfirewall firewall add rule name="CareerBridge 8080" dir=in action=allow protocol=TCP localport=8080`
If login does nothing on the phone, this rule is missing (or the PC's IP changed: update `client/.env.android`).

### Emulator build (no firewall change needed)
`cd client` -> `$env:VITE_API_BASE_URL="http://10.0.2.2:8080"; npm run build:android` (PowerShell), then Run in Android Studio.
Rebuild normally (`npm run build:android`) before installing on a phone.

## 2. Checks (tick each, note phone model + Android version)
| # | Check | Expected |
|---|---|---|
| 1 | App icon & name on home screen | Mother-and-child icon, name "CareerBridge" |
| 2 | Cold start | White splash with logo → intro animation → login. No purple/indigo flash, no stutter |
| 3 | Demo login → Pregnant (Ananya) | Home with "Health" first, bottom bar visible, not hidden behind the phone's buttons |
| 4 | Status bar | White with dark icons; nothing drawn under it or the notch |
| 5 | Android **back** button | Goes to previous screen; on Home shows "Press back again to exit"; second press exits |
| 6 | AI Mentor → Career Mentor | Ask "Which jobs match me?" → answer in ~10 s |
| 7 | Chat input + keyboard | Keyboard does not cover the message box |
| 8 | AI Mentor → Health Reports | Tick consent → camera button → photograph `docs/demo-samples/sample-lab-report-photo.jpg` on the PC screen → results table appears |
| 9 | Add reminder | First time: Android asks to allow notifications → Allow. Reminder saved |
| 10 | Phone notification | Add a reminder for 2–3 minutes from now (e.g. ask "remind me to drink water in 3 minutes" or edit in Reminders). Lock the phone → notification arrives (may be a few minutes late by design) |
| 11 | Tap the notification | Opens Health & Family → Reminders |
| 12 | Pause / delete reminder | Phone notification no longer arrives |
| 13 | Passport evidence / resume link | Opens the file (no "page not found") |
| 14 | Rotate phone / small phone | Layout readable, no sideways scrolling |

## 3. Report issues
For each failure: check number, what you saw, a screenshot, phone model and Android version.
