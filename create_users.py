#!/usr/bin/env python3
"""Create the 2 admin + 50 fan logins in Supabase. Run ON YOUR OWN COMPUTER (never upload this key anywhere).

  export SUPABASE_URL="https://YOUR-PROJECT-ID.supabase.co"
  export SUPABASE_SERVICE_KEY="your service_role key"     # Project Settings -> API
  python3 tools/create_users.py

Writes private/logins.csv with the passwords to hand out. Safe to re-run: existing usernames are skipped.
"""
import csv, json, os, secrets, sys, urllib.request, urllib.error

URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
KEY = os.environ.get("SUPABASE_SERVICE_KEY", "")
DOMAIN = "members.goddessbella.site"          # must match LOGIN_DOMAIN in config.js
ADMINS = ["admin_manager", "goddess_bella"]    # change the first to your preferred name
FAN_COUNT = 50
ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"

if not URL or not KEY:
    sys.exit("Set SUPABASE_URL and SUPABASE_SERVICE_KEY first (see top of this file).")

def call(method, path, body=None):
    req = urllib.request.Request(URL + path, method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"apikey": KEY, "Authorization": "Bearer " + KEY,
                 "Content-Type": "application/json", "Prefer": "return=minimal"})
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()

def pw(n=14): return "".join(secrets.choice(ALPHABET) for _ in range(n))

rows = []
names = [(a, "admin") for a in ADMINS] + [(f"fan{i:02d}", "fan") for i in range(1, FAN_COUNT + 1)]
for name, role in names:
    password = pw()
    status, text = call("POST", "/auth/v1/admin/users",
        {"email": f"{name}@{DOMAIN}", "password": password, "email_confirm": True})
    if status >= 300:
        print(f"skip {name}: {text[:120]}"); continue
    if role == "admin":
        s2, t2 = call("PATCH", f"/rest/v1/profiles?username=eq.{name}", {"role": "admin"})
        if s2 >= 300: print(f"WARNING could not make {name} admin: {t2[:120]}")
    rows.append([name, password, role]); print("created", name, role)

os.makedirs("private", exist_ok=True)
path = "private/logins.csv"
new = not os.path.exists(path)
with open(path, "a", newline="") as f:
    w = csv.writer(f)
    if new: w.writerow(["username", "password", "role"])
    w.writerows(rows)
print(f"\nDone: {len(rows)} created. Passwords saved in {path} (do NOT upload).")
