# Emergency Blood & Organ Donor Matching Network
### Java OOP + JDBC + MySQL + Multithreading + Web Portal

A complete object-oriented system designed to match emergency blood and organ requests with available donors in real-time, backed by MySQL and featuring basic multithreading synchronization.

**Start with [STUDY_GUIDE.md](file:///STUDY_GUIDE.md) for complete viva answers on all OOP and Threading concepts.**

---

## 1. Quick Start

### Compile:
```powershell
javac -cp ".;lib/*" *.java
```

### Run Console Version:
```powershell
java -cp ".;lib/*" Main
```

### Run Web Portal:
```powershell
java -cp ".;lib/*" ApiServer
```
Then open `http://localhost:8080` in your browser.

---

## 2. Console Menu

| # | Action | Description |
|---|---|---|
| **1** | View All Donors | Reads all registered donors from MySQL |
| **2** | Register Donor | Add Blood or Organ donor (Inheritance & Encapsulation) |
| **3** | View Pending Requests | Lists queued emergency patient requests |
| **4** | Raise Emergency Request | Create blood/organ request with urgency 1–5 |
| **5** | Match Pending Request | Runs biological matching logic & saves JDBC transaction |
| **6** | Availability & Match Report | Shows stock breakdown and recent allocation history |
| **0** | Exit | Closes scanner and prints final stats |

---

## 3. Web Portal Roles

The web interface (`web/index.html`) includes a role selection screen:
- 🏥 **Hospital Staff (`hospital_staff` / `hospital123`)**: Emergency request creation, donor matching, live contention simulation.
- 🩸 **Donor Portal (`donor_volunteer` / `donor123`)**: Donor registration form and blood stock shortage tracker.
- 🛡️ **System Administrator (`admin` / `admin123`)**: Complete network telemetry and registry oversight.

---

## 4. Multithreading Summary for Viva

- **Thread Class:** `HospitalThread` (`extends Thread`).
- **Core Methods:** `start()`, `run()`, `join()`, `setPriority()`.
- **Race Condition Prevention:** The `matchRequest()` method in `MatchingService` is marked `synchronized` to ensure two hospital threads requesting blood at the same time never allocate the same donor twice.
