#!/usr/bin/env python3
"""Generate logins. Run:  python3 tools/make_users.py
- users.json  -> public file the site reads (only salted hashes, safe-ish to publish)
- private/logins.csv -> the plain passwords to hand out. NEVER upload this (it is in .gitignore).
Re-running makes NEW passwords for everyone. Edit ADMINS / FAN_COUNT below if needed."""
import csv, hashlib, json, os, secrets

ADMINS = ["admin_manager", "goddess_bella"]   # change the first name to yours
FAN_COUNT = 50
ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"

def pw(n=14): return "".join(secrets.choice(ALPHABET) for _ in range(n))
def hsh(salt, p): return hashlib.sha256(f"{salt}:{p}".encode()).hexdigest()

rows, users = [], []
def add(u, role):
    p, salt = pw(), secrets.token_hex(8)
    users.append({"u": u, "role": role, "salt": salt, "h": hsh(salt, p)})
    rows.append([u, p, role])

for a in ADMINS: add(a, "admin")
for i in range(1, FAN_COUNT + 1): add(f"fan{i:02d}", "fan")

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
json.dump(users, open(os.path.join(root, "users.json"), "w"), indent=1)
os.makedirs(os.path.join(root, "private"), exist_ok=True)
with open(os.path.join(root, "private", "logins.csv"), "w", newline="") as f:
    w = csv.writer(f); w.writerow(["username", "password", "role"]); w.writerows(rows)
print(f"Done: {len(users)} logins. Passwords are in private/logins.csv (do NOT upload).")
