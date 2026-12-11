# API contract (what the web page can ask the Java server)

Base address: the same address that serves the page, for example `http://localhost:8080`.
Use RELATIVE urls in the page code, like `fetch('/api/stats')`, so no address is hard-coded.

Every answer is JSON. Success answers contain `"ok": true`. Errors contain `"ok": false` and an `"error"` message that is safe to show to the user.
POST bodies are form-style, not JSON. In JavaScript:

    fetch('/api/donors', { method: 'POST', body: new URLSearchParams({ name: 'Asha', age: 30, city: 'Puri', bloodGroup: 'O+' }) })

## Reading data (GET)

| Address | Returns |
|---|---|
| `/api/health` | `{ ok, status }` |
| `/api/stats` | `{ totalDonors, availableDonors, pendingRequests, matches, byGroup: [ { group, available } x 8 ] }` |
| `/api/hospitals` | `{ hospitals: [ { id, name, city } ] }` (50 hospitals, for a drop-down) |
| `/api/donors` | `{ count, donors: [ donor ] }`. Optional `?availability=AVAILABLE` (or RESERVED, UNAVAILABLE) |
| `/api/requests/pending` | `{ count, requests: [ request ] }` most urgent first |
| `/api/compatible?requestId=20` | `{ count, donors: [ donor ] }` donors who could give to that request |
| `/api/matches` | `{ matches: [ { matchId, donor, donorGroup, recipient, recipientGroup, hospital, matchedAt, status } ] }` latest 20 |
| `/api/activity` | `{ activity: [ { logId, event, requestId, donorId, message, loggedAt } ] }` latest 20. `event` is REQUEST_CREATED, URGENT_ALERT or MATCH_CREATED |

`donor` = `{ id, name, age, bloodGroup, type ("BLOOD" or "ORGAN"), organ (or null), city, availability ("AVAILABLE", "RESERVED", "UNAVAILABLE") }`

`request` = `{ id, type, organ (or null), status, recipient: { id, name, age, bloodGroup, urgency (1 to 5) }, hospital: { id, name, city } }`

## Changing data (POST, form fields)

| Address | Fields | Notes |
|---|---|---|
| `/api/donors` | `name, age (18-65), city, bloodGroup, organType (optional)` | Leave `organType` out for a blood donor. Returns `{ donor }` with status 201. |
| `/api/requests` | `name, age, bloodGroup, urgency (1-5), hospitalId (1-50), type (BLOOD or ORGAN), organ (only if ORGAN)` | Returns `{ request }`, status 201. |
| `/api/match` | `requestId, method ("java" or "procedure")` | Finds and reserves a donor. Returns `{ method, match: { requestId, requestType, recipient, hospital, donor } }`. |
| `/api/dispatch` | none | Tries to match EVERY pending request, one after another, most urgent first, so critical patients get scarce donors first. Returns `{ checked, matched, waiting, results: [ { requestId, recipient, urgency, bloodGroup, status ("MATCHED" or "WAITING"), donor (or null), note } ] }`. A request that stays WAITING simply has no compatible available donor right now. |
| `/api/simulate` | none | Runs the thread demo: five hospitals ask for A+ blood at once. Takes about 2 seconds. Returns `{ round1: [thread], round2: [thread], duplicateDonors }`. A `thread` is `{ thread, priority, requestId, collision, outcome }`. |

`method: "java"` means Java chooses the donor and saves with a JDBC transaction. `method: "procedure"` means the stored procedure in MySQL does the work. The result is the same; the page can offer both as a talking point.

## Errors

| Status | Meaning | Example `error` |
|---|---|---|
| 400 | Bad or missing input | "Invalid blood group: Z+", "Missing field: age", "Request 61 is not pending" |
| 409 | Valid input but cannot be done now | "No compatible donor available for request #63", "Donor ... is not available" |
| 404 | Unknown address | "No such endpoint: GET /api/nothing" |
| 500 | Database or server problem | "Database error: ..." |

## Things the page should handle
- Blood groups are exactly: A+, A-, B+, B-, AB+, AB-, O+, O-.
- Organs used in the data: KIDNEY, LIVER, CORNEA, HEART, LUNG. Any other organ is accepted but nobody can supply it.
- A 409 on `/api/match` is normal and should look like a friendly message, not a crash.
- The data changes when anyone matches or registers, so refresh lists after every action and every few seconds.
