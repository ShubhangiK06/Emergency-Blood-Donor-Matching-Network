-- Emergency Blood & Organ Donor Matching Network

CREATE DATABASE IF NOT EXISTS donor_network;
USE donor_network;


DROP TABLE IF EXISTS ActivityLog; 
DROP TABLE IF EXISTS Matches;
DROP TABLE IF EXISTS DonationRequests;
DROP TABLE IF EXISTS Recipients;
DROP TABLE IF EXISTS Donors;
DROP TABLE IF EXISTS Hospitals;


CREATE TABLE Hospitals (
    hospital_id   INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    city          VARCHAR(50)  NOT NULL,
    phone         VARCHAR(15)  UNIQUE
);

CREATE TABLE Donors (
    donor_id      INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    age           INT NOT NULL,
    blood_group   VARCHAR(3)   NOT NULL,
    donor_type    VARCHAR(5)   NOT NULL,
    organ_type    VARCHAR(20),
    city          VARCHAR(50)  NOT NULL,
    availability  VARCHAR(12)  NOT NULL DEFAULT 'AVAILABLE',
    registered_on TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_donor_age   CHECK (age BETWEEN 18 AND 65),
    CONSTRAINT chk_donor_bg    CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
    CONSTRAINT chk_donor_type  CHECK (donor_type IN ('BLOOD','ORGAN')),
    CONSTRAINT chk_donor_avail CHECK (availability IN ('AVAILABLE','RESERVED','UNAVAILABLE')),
    CONSTRAINT chk_donor_organ CHECK (
        (donor_type = 'BLOOD' AND organ_type IS NULL) OR
        (donor_type = 'ORGAN' AND organ_type IS NOT NULL)
    )
);

CREATE TABLE Recipients (
    recipient_id  INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    age           INT          NOT NULL,
    blood_group   VARCHAR(3)   NOT NULL,
    hospital_id   INT          NOT NULL,
    urgency_level INT          NOT NULL DEFAULT 1,

    CONSTRAINT chk_rec_age     CHECK (age BETWEEN 0 AND 120),
    CONSTRAINT chk_rec_bg      CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
    CONSTRAINT chk_rec_urgency CHECK (urgency_level BETWEEN 1 AND 5),
    CONSTRAINT fk_rec_hospital FOREIGN KEY (hospital_id) REFERENCES Hospitals(hospital_id)
);

CREATE TABLE DonationRequests (
    request_id    INT AUTO_INCREMENT PRIMARY KEY,
    recipient_id  INT         NOT NULL,
    request_type  VARCHAR(5)  NOT NULL,
    organ_needed  VARCHAR(20),
    status        VARCHAR(10) NOT NULL DEFAULT 'PENDING',
    requested_at  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_req_type   CHECK (request_type IN ('BLOOD','ORGAN')),
    CONSTRAINT chk_req_status CHECK (status IN ('PENDING','MATCHED','CANCELLED','EXPIRED')),
    CONSTRAINT chk_req_organ  CHECK (
        (request_type = 'BLOOD' AND organ_needed IS NULL) OR
        (request_type = 'ORGAN' AND organ_needed IS NOT NULL)
    ),
    CONSTRAINT fk_req_recipient FOREIGN KEY (recipient_id) REFERENCES Recipients(recipient_id)
);

CREATE TABLE Matches (
    match_id      INT AUTO_INCREMENT PRIMARY KEY,
    request_id    INT         NOT NULL UNIQUE,
    donor_id      INT         NOT NULL,
    matched_at    TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status        VARCHAR(10) NOT NULL DEFAULT 'CONFIRMED',

    CONSTRAINT chk_match_status CHECK (status IN ('CONFIRMED','COMPLETED','FAILED')),
    CONSTRAINT fk_match_request FOREIGN KEY (request_id) REFERENCES DonationRequests(request_id),
    CONSTRAINT fk_match_donor   FOREIGN KEY (donor_id)   REFERENCES Donors(donor_id)
);

