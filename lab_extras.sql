
USE donor_network;

DROP TABLE IF EXISTS Blood_Donors_Demo;
DROP TABLE IF EXISTS Organ_Donors_Demo;
DROP TABLE IF EXISTS Donor_Temp;
DROP TABLE IF EXISTS Donor_Demo;



CREATE TABLE Donor_Demo (
    donor_id    INT,
    name        VARCHAR(100),
    age         INT,
    blood_group VARCHAR(3),
    city        VARCHAR(50)
);

INSERT INTO Donor_Demo (donor_id, name, age, blood_group, city)
SELECT donor_id, name, age, blood_group, city FROM Donors WHERE donor_id <= 10;

DESCRIBE Donor_Demo;

ALTER TABLE Donor_Demo ADD COLUMN weight_kg DECIMAL(5,2);
ALTER TABLE Donor_Demo ADD COLUMN last_donation DATE;

ALTER TABLE Donor_Demo MODIFY COLUMN city VARCHAR(80);

ALTER TABLE Donor_Demo RENAME COLUMN weight_kg TO weight;

ALTER TABLE Donor_Demo DROP COLUMN last_donation;

ALTER TABLE Donor_Demo RENAME TO Donor_Temp;
ALTER TABLE Donor_Temp RENAME TO Donor_Demo;

DESCRIBE Donor_Demo;





ALTER TABLE Donor_Demo ADD PRIMARY KEY (donor_id);


ALTER TABLE Donor_Demo MODIFY COLUMN name VARCHAR(100) NOT NULL;


ALTER TABLE Donor_Demo ADD CONSTRAINT uq_demo_name UNIQUE (name);


ALTER TABLE Donor_Demo ADD CONSTRAINT chk_demo_age CHECK (age BETWEEN 18 AND 65);

ALTER TABLE Donor_Demo ADD COLUMN hospital_id INT;
UPDATE Donor_Demo SET hospital_id = 1 WHERE donor_id > 0;
ALTER TABLE Donor_Demo
    ADD CONSTRAINT fk_demo_hospital FOREIGN KEY (hospital_id) REFERENCES Hospitals(hospital_id);

SHOW CREATE TABLE Donor_Demo;


ALTER TABLE Donor_Demo DROP CONSTRAINT chk_demo_age;     
ALTER TABLE Donor_Demo DROP INDEX uq_demo_name;           
ALTER TABLE Donor_Demo DROP FOREIGN KEY fk_demo_hospital; 

ALTER TABLE Donor_Demo ALTER COLUMN city SET DEFAULT 'Unknown';

SHOW CREATE TABLE Donor_Demo;



INSERT INTO Donor_Demo (donor_id, name, age, blood_group, city)
VALUES (700, 'Default City Donor', 30, 'A+', DEFAULT);
SELECT donor_id, name, city FROM Donor_Demo WHERE donor_id = 700;


INSERT INTO Donor_Demo (donor_id, name, age, blood_group, city)
VALUES (1,   'Updated Donor', 29, 'O+', 'Puri'),
       (800, 'Brand New Donor', 31, 'A+', 'Puri')
ON DUPLICATE KEY UPDATE name = VALUES(name), age = VALUES(age), city = VALUES(city);
SELECT donor_id, name, city FROM Donor_Demo WHERE donor_id IN (1, 800);


CREATE TABLE Blood_Donors_Demo (donor_id INT PRIMARY KEY, name VARCHAR(100));
CREATE TABLE Organ_Donors_Demo (donor_id INT PRIMARY KEY, name VARCHAR(100), organ_type VARCHAR(20));

START TRANSACTION;
INSERT INTO Blood_Donors_Demo SELECT donor_id, name FROM Donors WHERE donor_type = 'BLOOD';
INSERT INTO Organ_Donors_Demo SELECT donor_id, name, organ_type FROM Donors WHERE donor_type = 'ORGAN';
COMMIT;

SELECT 'Blood_Donors_Demo' AS tbl, COUNT(*) AS n FROM Blood_Donors_Demo
UNION ALL SELECT 'Organ_Donors_Demo', COUNT(*) FROM Organ_Donors_Demo;


TRUNCATE TABLE Donor_Demo;
SELECT COUNT(*) AS rows_after_truncate FROM Donor_Demo;

SELECT DISTINCT city FROM Donors ORDER BY city;

SELECT h.name AS hospital, rec.name AS recipient
FROM Recipients rec
RIGHT JOIN Hospitals h ON rec.hospital_id = h.hospital_id
ORDER BY h.hospital_id
LIMIT 12;

SELECT h.name AS hospital, rec.name AS recipient
FROM Hospitals h LEFT JOIN Recipients rec ON h.hospital_id = rec.hospital_id
UNION
SELECT h.name, rec.name
FROM Hospitals h RIGHT JOIN Recipients rec ON h.hospital_id = rec.hospital_id
LIMIT 12;


DROP TABLE IF EXISTS Blood_Donors_Demo;
DROP TABLE IF EXISTS Organ_Donors_Demo;
DROP TABLE IF EXISTS Donor_Demo;
