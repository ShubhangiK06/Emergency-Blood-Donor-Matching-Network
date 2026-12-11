USE donor_network;


START TRANSACTION;

INSERT INTO Donors (donor_id, name, age, blood_group, donor_type, organ_type, city)
VALUES (1001, 'Test Donor', 30, 'O+', 'BLOOD', NULL, 'Bhubaneswar');

UPDATE Donors SET availability = 'RESERVED' WHERE donor_id = 1001;

DELETE FROM Donors WHERE donor_id = 1001;

ROLLBACK;   



SELECT name, blood_group, city FROM Donors LIMIT 10;

SELECT donor_id, name, blood_group, city
FROM Donors
WHERE donor_type = 'ORGAN'
  AND organ_type = 'KIDNEY'
  AND city = 'Bhubaneswar'
  AND availability = 'AVAILABLE';

SELECT donor_id, name, age FROM Donors WHERE age BETWEEN 25 AND 40;
SELECT donor_id, name, blood_group FROM Donors WHERE blood_group IN ('O+', 'O-');
SELECT hospital_id, name FROM Hospitals WHERE name LIKE 'City%';
SELECT donor_id, name FROM Donors WHERE organ_type IS NULL;   



SELECT recipient_id, name, blood_group, urgency_level
FROM Recipients
ORDER BY urgency_level DESC, name ASC;


SELECT recipient_id, name, blood_group, urgency_level
FROM Recipients
WHERE urgency_level >= 4 AND (blood_group = 'O+' OR blood_group = 'O-');


SELECT COUNT(*)                       AS total_donors,
       COUNT(DISTINCT city)           AS cities_covered,
       AVG(age)                       AS average_age,
       MAX(age)                       AS oldest,
       MIN(age)                       AS youngest
FROM Donors;

SELECT donor_id, name, IFNULL(organ_type, 'BLOOD ONLY') AS gives
FROM Donors
LIMIT 10;

SELECT blood_group, COUNT(*) AS available_donors
FROM Donors
WHERE availability = 'AVAILABLE'
GROUP BY blood_group
ORDER BY available_donors DESC;


SELECT blood_group, COUNT(*) AS available_donors
FROM Donors
WHERE availability = 'AVAILABLE'
GROUP BY blood_group
HAVING COUNT(*) < 3;

SELECT rec.urgency_level,
       COUNT(*) AS matched_requests,
       AVG(TIMESTAMPDIFF(HOUR, r.requested_at, m.matched_at)) AS avg_hours_to_match
FROM Matches m
JOIN DonationRequests r ON m.request_id = r.request_id
JOIN Recipients rec     ON r.recipient_id = rec.recipient_id
GROUP BY rec.urgency_level
ORDER BY rec.urgency_level DESC;


SELECT r.request_id, rec.name AS recipient, h.name AS hospital,
       r.request_type, r.status
FROM DonationRequests r
INNER JOIN Recipients rec ON r.recipient_id = rec.recipient_id
INNER JOIN Hospitals h    ON rec.hospital_id = h.hospital_id
ORDER BY r.request_id
LIMIT 15;

SELECT m.match_id, d.name AS donor, d.blood_group AS donor_group,
       rec.name AS recipient, rec.blood_group AS recipient_group,
       h.name AS hospital, m.status
FROM Matches m
JOIN Donors d            ON m.donor_id = d.donor_id
JOIN DonationRequests r  ON m.request_id = r.request_id
JOIN Recipients rec      ON r.recipient_id = rec.recipient_id
JOIN Hospitals h         ON rec.hospital_id = h.hospital_id
ORDER BY m.match_id
LIMIT 15;


SELECT recipient_id, name, request_id, request_type
FROM Recipients NATURAL JOIN DonationRequests
LIMIT 10;


SELECT d1.name AS donor_1, d2.name AS donor_2, d1.blood_group, d1.city
FROM Donors d1
JOIN Donors d2
  ON d1.blood_group = d2.blood_group
 AND d1.city = d2.city
 AND d1.donor_id < d2.donor_id
WHERE d1.availability = 'AVAILABLE' AND d2.availability = 'AVAILABLE'
ORDER BY d1.city, d1.blood_group
LIMIT 15;

SELECT a.name AS more_urgent, a.urgency_level,
       b.name AS less_urgent, b.urgency_level AS their_level, a.hospital_id
FROM Recipients a
JOIN Recipients b
  ON a.hospital_id = b.hospital_id
 AND a.urgency_level > b.urgency_level
ORDER BY a.hospital_id
LIMIT 15;


SELECT d.donor_id, d.name, d.blood_group, d.availability
FROM Donors d
LEFT JOIN Matches m ON d.donor_id = m.donor_id
WHERE m.match_id IS NULL;


SELECT h.name, COUNT(rec.recipient_id) AS recipients
FROM Hospitals h
LEFT JOIN Recipients rec ON h.hospital_id = rec.hospital_id
GROUP BY h.hospital_id, h.name
ORDER BY recipients DESC
LIMIT 10;


SELECT bg.blood_group, t.request_type
FROM (SELECT DISTINCT blood_group FROM Donors) bg
CROSS JOIN (SELECT DISTINCT request_type FROM DonationRequests) t;



SELECT recipient_id, name, urgency_level
FROM Recipients
WHERE urgency_level > (SELECT AVG(urgency_level) FROM Recipients);

SELECT donor_id, name, blood_group
FROM Donors
WHERE donor_id IN (SELECT donor_id FROM Matches)
LIMIT 10;

SELECT request_id, recipient_id, request_type, requested_at
FROM DonationRequests
WHERE request_id NOT IN (SELECT request_id FROM Matches)
  AND status = 'PENDING';


SELECT r.recipient_id, r.name, r.blood_group, r.urgency_level
FROM Recipients r
WHERE r.urgency_level > (SELECT AVG(r2.urgency_level)
                         FROM Recipients r2
                         WHERE r2.blood_group = r.blood_group)
ORDER BY r.blood_group;


SELECT h.hospital_id, h.name
FROM Hospitals h
WHERE EXISTS (SELECT 1
              FROM Recipients rec
              JOIN DonationRequests r ON r.recipient_id = rec.recipient_id
              WHERE rec.hospital_id = h.hospital_id
                AND r.status = 'PENDING');



SELECT r.request_id, rec.name AS recipient, rec.blood_group AS needs,
       rec.urgency_level, d.donor_id, d.name AS donor, d.blood_group AS gives
FROM DonationRequests r
JOIN Recipients rec ON r.recipient_id = rec.recipient_id
JOIN Donors d
  ON  d.availability = 'AVAILABLE'
  AND d.donor_type   = r.request_type
  AND (d.organ_type = r.organ_needed OR r.request_type = 'BLOOD')
  AND (   d.blood_group = rec.blood_group
       OR d.blood_group = 'O-'
       OR rec.blood_group = 'AB+'
       OR (d.blood_group = 'O+' AND rec.blood_group IN ('A+', 'B+'))
       OR (d.blood_group = 'A-' AND rec.blood_group IN ('A+', 'AB-'))
       OR (d.blood_group = 'B-' AND rec.blood_group IN ('B+', 'AB-')) )
WHERE r.status = 'PENDING'
ORDER BY rec.urgency_level DESC, r.request_id;


SELECT d.donor_id, d.name, d.blood_group, COUNT(*) AS competing_requests
FROM DonationRequests r
JOIN Recipients rec ON r.recipient_id = rec.recipient_id
JOIN Donors d
  ON  d.availability = 'AVAILABLE'
  AND d.donor_type   = r.request_type
  AND (d.organ_type = r.organ_needed OR r.request_type = 'BLOOD')
  AND (   d.blood_group = rec.blood_group
       OR d.blood_group = 'O-'
       OR rec.blood_group = 'AB+'
       OR (d.blood_group = 'O+' AND rec.blood_group IN ('A+', 'B+'))
       OR (d.blood_group = 'A-' AND rec.blood_group IN ('A+', 'AB-'))
       OR (d.blood_group = 'B-' AND rec.blood_group IN ('B+', 'AB-')) )
WHERE r.status = 'PENDING'
GROUP BY d.donor_id, d.name, d.blood_group
HAVING COUNT(*) > 1;

SHOW TABLES;

