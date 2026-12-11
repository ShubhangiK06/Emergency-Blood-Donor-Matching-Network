USE donor_network;

DROP TABLE IF EXISTS ActivityLog;
CREATE TABLE ActivityLog (
    log_id      INT AUTO_INCREMENT PRIMARY KEY,
    event_type  VARCHAR(20)  NOT NULL,
    request_id  INT,
    donor_id    INT,
    message     VARCHAR(150) NOT NULL,
    logged_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_log_event CHECK (event_type IN ('REQUEST_CREATED','URGENT_ALERT','MATCH_CREATED')),
    CONSTRAINT fk_log_request FOREIGN KEY (request_id) REFERENCES DonationRequests(request_id),
    CONSTRAINT fk_log_donor   FOREIGN KEY (donor_id)   REFERENCES Donors(donor_id)
);

INSERT INTO ActivityLog (event_type, request_id, donor_id, message, logged_at)
SELECT 'REQUEST_CREATED', r.request_id, NULL,
       CONCAT('Request raised for ', rec.name), r.requested_at
FROM DonationRequests r JOIN Recipients rec ON r.recipient_id = rec.recipient_id;

INSERT INTO ActivityLog (event_type, request_id, donor_id, message, logged_at)
SELECT 'URGENT_ALERT', r.request_id, NULL,
       CONCAT('URGENT: ', rec.name, ' needs help (level ', rec.urgency_level, ')'), r.requested_at
FROM DonationRequests r JOIN Recipients rec ON r.recipient_id = rec.recipient_id
WHERE rec.urgency_level >= 4;

INSERT INTO ActivityLog (event_type, request_id, donor_id, message, logged_at)
SELECT 'MATCH_CREATED', m.request_id, m.donor_id,
       CONCAT('Donor ', d.name, ' matched'), m.matched_at
FROM Matches m JOIN Donors d ON m.donor_id = d.donor_id;


DROP TRIGGER IF EXISTS trg_match_before_insert;
DROP TRIGGER IF EXISTS trg_match_after_insert;
DROP TRIGGER IF EXISTS trg_request_after_insert;
DROP PROCEDURE IF EXISTS sp_find_compatible;
DROP PROCEDURE IF EXISTS sp_match_request;


DELIMITER //

CREATE TRIGGER trg_match_before_insert
BEFORE INSERT ON Matches
FOR EACH ROW
BEGIN
    DECLARE v_avail  VARCHAR(12);
    DECLARE v_dtype  VARCHAR(5);
    DECLARE v_status VARCHAR(10);
    DECLARE v_rtype  VARCHAR(5);

    SELECT availability, donor_type INTO v_avail, v_dtype
    FROM Donors WHERE donor_id = NEW.donor_id FOR UPDATE;

    SELECT status, request_type INTO v_status, v_rtype
    FROM DonationRequests WHERE request_id = NEW.request_id FOR UPDATE;

    IF (v_avail <> 'AVAILABLE') OR (v_status <> 'PENDING') OR (v_dtype <> v_rtype) THEN
        SET NEW.request_id = NULL;
    END IF;
END//


CREATE TRIGGER trg_match_after_insert
AFTER INSERT ON Matches
FOR EACH ROW
BEGIN
    UPDATE Donors SET availability = 'RESERVED' WHERE donor_id = NEW.donor_id;
    UPDATE DonationRequests SET status = 'MATCHED' WHERE request_id = NEW.request_id;
    INSERT INTO ActivityLog (event_type, request_id, donor_id, message)
    VALUES ('MATCH_CREATED', NEW.request_id, NEW.donor_id,
            CONCAT('Donor ', NEW.donor_id, ' matched to request ', NEW.request_id));
END//


CREATE TRIGGER trg_request_after_insert
AFTER INSERT ON DonationRequests
FOR EACH ROW
BEGIN
    DECLARE v_urgency INT;
    DECLARE v_name    VARCHAR(100);

    SELECT urgency_level, name INTO v_urgency, v_name
    FROM Recipients WHERE recipient_id = NEW.recipient_id;

    INSERT INTO ActivityLog (event_type, request_id, message)
    VALUES ('REQUEST_CREATED', NEW.request_id, CONCAT('Request raised for ', v_name));

    IF v_urgency >= 4 THEN
        INSERT INTO ActivityLog (event_type, request_id, message)
        VALUES ('URGENT_ALERT', NEW.request_id,
                CONCAT('URGENT: ', v_name, ' needs help (level ', v_urgency, ')'));
    END IF;
END//



CREATE PROCEDURE sp_find_compatible(IN p_request_id INT)
BEGIN
    SELECT d.donor_id, d.name, d.blood_group, d.city, d.organ_type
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
    WHERE r.request_id = p_request_id
    ORDER BY (d.blood_group = rec.blood_group) DESC, d.registered_on;
END//


CREATE PROCEDURE sp_match_request(IN p_request_id INT,
                                  OUT p_donor_id INT,
                                  OUT p_message VARCHAR(100))
BEGIN
    DECLARE v_status VARCHAR(10);
    DECLARE v_type   VARCHAR(5);
    DECLARE v_organ  VARCHAR(20);
    DECLARE v_bg     VARCHAR(3);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_donor_id = NULL;
        SET p_message  = 'Failed: transaction rolled back';
    END;

    SET p_donor_id = NULL;
    START TRANSACTION;

    SELECT r.status, r.request_type, r.organ_needed, rec.blood_group
    INTO   v_status, v_type, v_organ, v_bg
    FROM   DonationRequests r
    JOIN   Recipients rec ON r.recipient_id = rec.recipient_id
    WHERE  r.request_id = p_request_id
    FOR UPDATE;

    IF v_status IS NULL THEN
        ROLLBACK;
        SET p_message = 'Request not found';
    ELSEIF v_status <> 'PENDING' THEN
        ROLLBACK;
        SET p_message = 'Request is not pending';
    ELSE
        SELECT d.donor_id INTO p_donor_id
        FROM   Donors d
        WHERE  d.availability = 'AVAILABLE'
          AND  d.donor_type   = v_type
          AND  (v_type = 'BLOOD' OR d.organ_type = v_organ)
          AND  (   d.blood_group = v_bg
                OR d.blood_group = 'O-'
                OR v_bg = 'AB+'
                OR (d.blood_group = 'O+' AND v_bg IN ('A+', 'B+'))
                OR (d.blood_group = 'A-' AND v_bg IN ('A+', 'AB-'))
                OR (d.blood_group = 'B-' AND v_bg IN ('B+', 'AB-')) )
        ORDER BY (d.blood_group = v_bg) DESC, d.registered_on
        LIMIT 1
        FOR UPDATE;

        IF p_donor_id IS NULL THEN
            ROLLBACK;
            SET p_message = 'No compatible donor available';
        ELSE
            INSERT INTO Matches (request_id, donor_id)
            VALUES (p_request_id, p_donor_id);
            COMMIT;
            SET p_message = 'Matched';
        END IF;
    END IF;
END//

DELIMITER ;

SHOW TRIGGERS;
SHOW PROCEDURE STATUS WHERE Db = 'donor_network';
SELECT event_type, COUNT(*) AS entries FROM ActivityLog GROUP BY event_type;
