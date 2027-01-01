"""Export the corrected A6-Magasin (2).xlsx into app seed JSON files.

Source: C:\\Users\\houda\\Downloads\\Nouveau dossier\\A6-Magasin (2).xlsx
Output: data/employees.json, data/attendance.json, data/overtime.json
"""
import json
import math
import re
from datetime import date, datetime, time, timedelta
from pathlib import Path
from openpyxl import load_workbook

SRC = r"C:\Users\houda\Downloads\Nouveau dossier\A6-Magasin (2).xlsx"
OUT = Path(r"C:/Users/houda/WorkBuddy AI/2026-12-31-14-54-10/data")
OUT.mkdir(parents=True, exist_ok=True)
wb = load_workbook(SRC, data_only=True)
EPOCH = date(1899, 12, 30)


def serial(v):
    if isinstance(v, bool) or v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    if isinstance(v, datetime):
        return (v - datetime(1899, 12, 30)).total_seconds() / 86400
    if isinstance(v, date):
        return float((v - EPOCH).days)
    if isinstance(v, time):
        return (v.hour * 3600 + v.minute * 60 + v.second) / 86400
    return None


def iso_date(s):
    if s is None or abs(s - round(s)) > 1e-6:
        return None
    return (EPOCH + timedelta(days=int(round(s)))).isoformat()


def hhmm(s):
    if s is None:
        return None
    mins = int(round((s - math.floor(s)) * 1440)) % 1440
    return f"{mins // 60:02d}:{mins % 60:02d}"


def raw(v):
    return None if v is None or str(v).strip() == "" else str(v)


def trimmed(v):
    return raw(v).strip() if raw(v) is not None else None


def plausible_name(v):
    """Filter out dates, serial numbers and headers mistakenly placed in name columns."""
    if not v:
        return False
    if v.startswith(("Nom", "Responsable", "Suivi")):
        return False
    if re.match(r"^\d{5}(\.\d+)?$", v):
        return False
    if re.match(r"^\d{4}-\d{2}-\d{2}", v):
        return False
    if re.match(r"^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$", v):
        return False
    return bool(re.search(r"[A-Za-zÀ-ÿ]", v))


ATT_SHEETS = ["2026", "2027"]
OT_SHEETS = [" Heures-Supp De 01 A 12 2026", " Heures-Supp De 01 A 12 2027"]

# 1. Roster
eff = wb["Effectif"]
roster = []
for r in range(3, eff.max_row + 1):
    idx, nm = eff.cell(r, 1).value, trimmed(eff.cell(r, 2).value)
    if isinstance(idx, (int, float)) and nm:
        roster.append((int(idx), nm))
roster_names = {n for _, n in roster}
seen = set(roster_names)
for sn in ATT_SHEETS:
    ws = wb[sn]
    for r in range(8, ws.max_row + 1):
        v = trimmed(ws.cell(r, 1).value)
        if plausible_name(v):
            seen.add(v)
for sn in OT_SHEETS:
    ws = wb[sn]
    for r in range(2, ws.max_row + 1):
        v = trimmed(ws.cell(r, 6).value)
        if plausible_name(v) and "(du " not in v:
            seen.add(v)

# Collaborateurs ayant quitté l'entreprise / non actifs au DÉPÔT A6.
# Leurs saisies historiques sont conservées pour les cycles de paie passés,
# mais ils sont masqués des listes actives, suggestions et génération de codes.
REMOVED_EMPLOYEES = {
    # Hors Effectif (15)
    "ABDELALIM HABIB ALLAH MALIK", "ANAS ABOUFATH", "ANAS BOUSSERHANE",
    "AYMAN EL GHAZI", "FADIL ABDELAZIZ", "HAMZA JADIR", "JAAFARI Othmane",
    "MEHDI KHAIF", "MEHDI LAFRIKH", "Omar Ourazzouq", "RACHIDI TARIK",
    "SOUFIANE ILA", "YASSINE ERTIL", "YASSINE TAKATART", "khalil fikri",
    # Effectif mais sans activité ou départ ancien (5)
    "ELMIR Abdelali", "EL AOUD Achraf", "CHAMSSI Saad",
    "ZOUHARI Elbachir", "MAGANI Nabil",
}

employees = [
    {"id": i, "name": n, "inRoster": True, "rosterOrder": i,
     "active": n not in REMOVED_EMPLOYEES,
     "manager": "M. Ahmed RADI", "site": "DÉPÔT A6"}
    for i, n in roster
]
for k, n in enumerate(sorted(seen - roster_names), 100):
    employees.append({"id": k, "name": n, "inRoster": False, "rosterOrder": None,
                      "active": n not in REMOVED_EMPLOYEES,
                      "manager": "M. Ahmed RADI", "site": "DÉPÔT A6"})

# 2. Attendance (Suivi-Présence Personnel)
attendance = []
for sn in ATT_SHEETS:
    ws = wb[sn]
    label = start = end = None
    for r in range(1, ws.max_row + 1):
        cells = [ws.cell(r, c).value for c in range(1, 13)]
        hit = next((str(x) for x in cells if x is not None and "(du " in str(x)), None)
        if hit:
            label = hit.strip()
            m = re.search(r"(\d{2})/(\d{2})/(\d{4})\s*au\s*(\d{2})/(\d{2})/(\d{4})", hit)
            start = f"{m.group(3)}-{m.group(2)}-{m.group(1)}" if m else None
            end = f"{m.group(6)}-{m.group(5)}-{m.group(4)}" if m else None
            continue
        nm = trimmed(cells[0])
        if not plausible_name(nm):
            continue
        s = [serial(x) for x in cells[1:11]]
        attendance.append({
            "year": sn, "cycleLabel": label, "cycleStart": start, "cycleEnd": end,
            "employeeName": nm,
            "unpaidAbsenceFrom": iso_date(s[0]), "unpaidAbsenceTo": iso_date(s[1]),
            "unpaidTimeFrom": hhmm(s[2]) if s[2] is not None else None,
            "unpaidTimeTo": hhmm(s[3]) if s[3] is not None else None,
            "leaveFrom": iso_date(s[4]), "leaveTo": iso_date(s[5]),
            "tripFrom": iso_date(s[6]), "tripTo": iso_date(s[7]),
            "tripTimeFrom": hhmm(s[8]) if s[8] is not None else None,
            "tripTimeTo": hhmm(s[9]) if s[9] is not None else None,
            "motif": raw(cells[11]), "sourceRow": r,
        })

# 3. Overtime (Heures-Supp)
overtime = []
for sn in OT_SHEETS:
    ws = wb[sn]
    for r in range(2, ws.max_row + 1):
        e = serial(ws.cell(r, 5).value)
        nm = trimmed(ws.cell(r, 6).value)
        if e is None or e < 40000 or not nm or nm == "Nom collaborateur":
            continue
        du_s, a_s = serial(ws.cell(r, 9).value), serial(ws.cell(r, 10).value)
        du, a = (hhmm(du_s) if du_s is not None else None), (hhmm(a_s) if a_s is not None else None)
        dur = None
        if du_s is not None and a_s is not None:
            dur = round(((a_s - math.floor(a_s)) - (du_s - math.floor(du_s))) * 1440) / 60
        overtime.append({
            "sourceSheet": sn, "sourceRow": r, "statut": raw(ws.cell(r, 1).value),
            "date": iso_date(e), "employeeName": nm,
            "motif": raw(ws.cell(r, 7).value), "nature": raw(ws.cell(r, 8).value),
            "du": du, "a": a, "dureeHours": dur,
            "flag": trimmed(ws.cell(r, 12).value),
        })

(OUT / "removed_employees.json").write_text(
    json.dumps(sorted(REMOVED_EMPLOYEES), ensure_ascii=False, indent=2), encoding="utf-8"
)
print(OUT / "removed_employees.json", len(REMOVED_EMPLOYEES))

for name, obj in [("employees", employees), ("attendance", attendance), ("overtime", overtime)]:
    p = OUT / f"{name}.json"
    p.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")
    print(p, len(obj))
