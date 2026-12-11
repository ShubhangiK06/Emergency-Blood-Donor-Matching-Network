USE donor_network;

CREATE VIEW v_available_donors AS
SELECT donor_id, name, blood_group, donor_type, organ_type, city, availability
FROM Donors
WHERE availability = 'AVAILABLE'
WITH CHECK OPTION;

CREATE VIEW v_pending_requests AS
SELECT r.request_id, rec.name AS recipient, rec.blood_group, rec.urgency_level,
       h.name AS hospital, h.city, r.request_type, r.organ_needed, r.requested_at
FROM DonationRequests r
JOIN Recipients rec ON r.recipient_id = rec.recipient_id
JOIN Hospitals h    ON rec.hospital_id = h.hospital_id
WHERE r.status = 'PENDING';

CREATE VIEW  v_match_report AS
SELECT m.match_id, d.name AS donor, d.blood_group AS donor_group,
       rec.name AS recipient, rec.blood_group AS recipient_group,
       h.name AS hospital, m.matched_at, m.status
FROM Matches m
JOIN Donors d           ON m.donor_id = d.donor_id
JOIN DonationRequests r ON m.request_id = r.request_id
JOIN Recipients rec     ON r.recipient_id = rec.recipient_id
JOIN Hospitals h        ON rec.hospital_id = h.hospital_id;

CREATE VIEW v_blood_group_availability AS
SELECT blood_group, COUNT(*) AS available_donors
FROM Donors
WHERE availability = 'AVAILABLE'
GROUP BY blood_group;


SELECT * FROM v_available_donors LIMIT 10;
SELECT * FROM v_pending_requests ORDER BY urgency_level DESC;
SELECT * FROM v_match_report LIMIT 10;
SELECT * FROM v_blood_group_availability ORDER BY available_donors;

SELECT * FROM v_pending_requests WHERE urgency_level >= 4 AND city = 'Bhubaneswar';


START TRANSACTION;

UPDATE v_available_donors SET city = 'Puri' WHERE donor_id = 51;
SELECT donor_id, city FROM Donors WHERE donor_id = 51;   

ROLLBACK;

SELECT donor_id, city FROM Donors WHERE donor_id = 51;     


ALTER VIEW v_blood_group_availability AS
SELECT blood_group, COUNT(*) AS available_donors
FROM Donors
WHERE availability = 'AVAILABLE'
GROUP BY blood_group
HAVING COUNT(*) >= 1;

SHOW FULL TABLES WHERE Table_type = 'VIEW';

CREATE VIEW v_temp AS SELECT donor_id, name FROM Donors;
DROP VIEW v_temp;
