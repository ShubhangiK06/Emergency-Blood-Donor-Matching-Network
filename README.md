# Emergency Blood & Organ Donor Matching Network

A full-stack **RDBMS + Java OOP + JDBC** web application that connects hospitals with compatible blood and organ donors in real time, featuring clinical urgency triage, ACID database transactions, active triggers/stored procedures, and a live multithreaded race-condition simulation.

> **Live Demo:** https://emergency-blood-donor-matching-netw.vercel.app/ *(first load may take ~45s if the free Render backend is waking from sleep)*  
> **Backend API:** `https://emergency-blood-donor-matching-network.onrender.com/api/health`

---

## Tech Stack & Deployment Architecture

| Layer | Technology | Hosting |
|---|---|---|
| **Frontend** | HTML5, CSS3, Vanilla JS (Zero external dependencies) | Vercel (`donor-matching-jdbc/web`) |
| **Backend API** | Pure Java (`com.sun.net.httpserver`), OOP, Multithreading, JDBC | Render (Docker — `eclipse-temurin:21-jdk`) |
| **Database** | MySQL 8.4 (Triggers, Stored Procedures, Views, Constraints) | Raff Technologies (Managed MySQL 8.4) |

---

## Key Features

### 1. RDBMS Design & Database Concepts
- **Normalized Schema ([`schema.sql`](schema.sql)):** 6 tables (`Hospitals`, `Donors`, `Recipients`, `DonationRequests`, `Matches`, `ActivityLog`) with `PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE`, and domain `CHECK` constraints (age bounds, valid ABO/Rh blood groups, urgency 1–5, and blood/organ consistency).
- **Pre-seeded Dataset ([`data.sql`](data.sql)):** 50 hospitals, 81 donors, 55 recipients, 60 donation requests, and 50 historical matches.
- **SQL Views ([`views.sql`](views.sql)):**
  - `v_available_donors` (with `WITH CHECK OPTION`)
  - `v_pending_requests` (3-table join)
  - `v_match_report` (4-table join)
  - `v_blood_group_availability` (aggregated live stock)
- **Active Database — Triggers & Stored Procedures ([`tcl_objects.sql`](tcl_objects.sql)):**
  - `trg_match_before_insert` — validates donor availability, pending request status, and type compatibility before insert.
  - `trg_match_after_insert` — automatically marks the donor `RESERVED`, updates the request to `MATCHED`, and writes to `ActivityLog`.
  - `trg_request_after_insert` — logs new requests and generates `URGENT_ALERT` entries for urgency levels 4–5.
  - `sp_find_compatible` — queries biologically compatible available donors for a request.
  - `sp_match_request` — atomic matching transaction using `START TRANSACTION`, `SELECT ... FOR UPDATE` row-level locks, `COMMIT`, and `ROLLBACK`.
- **SQL Query Suite & DCL ([`queries.sql`](queries.sql), [`privileges.sql`](privileges.sql), [`tcl_demo.sql`](tcl_demo.sql), [`lab_extras.sql`](lab_extras.sql)):** Covers joins (`INNER`, `NATURAL`, `SELF`, `NON-EQUI`, `LEFT`, `CROSS`), subqueries (single-row, `IN`/`NOT IN`, correlated, `EXISTS`), `GROUP BY`/`HAVING`, `SAVEPOINT`/`ROLLBACK`, and role-based `GRANT`/`REVOKE`.

### 2. Java OOP & Concurrency (`donor-matching-jdbc/`)
- **OOP Architecture:** `Person` $\to$ `Donor` / `OrganDonor` / `Recipient`, `DonationRequest` $\to$ `BloodRequest` / `OrganRequest`, `Hospital`, `Match`, custom exceptions (`Exceptions.java`), and file logging (`MatchLogger.java`).
- **DAO + JDBC Layer:** `DBConnection.java`, `DonorDAO.java`, `RequestDAO.java`, `MatchDAO.java` with parameterized `PreparedStatement`s, `CallableStatement`s, and explicit transaction control.
- **Multithreading & Race Condition Demo:** `HospitalThread.java` & `MatchingService.java` demonstrate 5 concurrent hospital threads competing for the same blood group, comparing unsynchronized contention against `synchronized` locking + database `FOR UPDATE` row locks.

### 3. Web Portal Screens (`donor-matching-jdbc/web/`)
1. **Role Selection Portal:** Quick demo login for **Hospital Staff**, **Donor Portal**, and **System Admin**.
2. **Dashboard:** Live KPI cards, 8-group blood stock bar chart, and real-time `ActivityLog` feed.
3. **Donors Directory:** Search, availability filter, and inline donor registration validated against MySQL constraints.
4. **Emergency Requests Queue:** Triage queue ordered by urgency (1–5), compatible donor lookup, single dispatch, and batch urgency dispatch.
5. **Matches Log:** Complete donor $\to$ recipient $\to$ hospital audit history.
6. **Live Race Demo:** Interactive side-by-side concurrency simulation showing zero duplicate donor allocations.

---

## Project Structure

```text
├── schema.sql                  # DDL: database, tables, and integrity constraints
├── data.sql                    # Sample dataset (50+ rows per core table)
├── views.sql                   # Simple, join, and aggregate SQL views
├── tcl_objects.sql             # ActivityLog table, 3 triggers, 2 stored procedures
├── tcl_demo.sql                # Transaction demos (COMMIT, ROLLBACK, SAVEPOINT)
├── queries.sql                 # Full RDBMS query suite (joins, subqueries, matching)
├── privileges.sql              # DCL user roles (admin, hospital, donor)
├── lab_extras.sql              # Additional DDL/DML/join exercises
└── donor-matching-jdbc/
    ├── Dockerfile              # Container build for Render deployment
    ├── ApiServer.java          # Built-in HTTP server + REST endpoints
    ├── DBConnection.java       # Env-var & db.properties JDBC connection manager
    ├── MatchingService.java    # Core matching engine & synchronized concurrency control
    ├── *DAO.java               # JDBC data access layer
    ├── db.properties.example   # Local MySQL configuration template
    ├── lib/                    # MySQL Connector/J driver
    └── web/                    # Static frontend hosted on Vercel
        ├── index.html
        ├── css/style.css
        └── js/
            ├── config.js
            └── app.js
```

---

## Run Locally

### 1. Database Setup
Run the SQL scripts in MySQL Workbench (or CLI) in order:
1. `schema.sql`
2. `data.sql`
3. `views.sql`
4. `tcl_objects.sql`

### 2. Configure Database Connection
Copy `donor-matching-jdbc/db.properties.example` to `donor-matching-jdbc/db.properties` and add your local MySQL credentials:
```properties
url=jdbc:mysql://localhost:3306/donor_network?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
user=root
password=your_mysql_password
```

### 3. Compile & Start Backend + Web Portal
```powershell
cd donor-matching-jdbc
javac -cp ".;lib/*" *.java
java -cp ".;lib/*" ApiServer
```
Open **`http://localhost:8080`** in your browser.
