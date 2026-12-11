USE donor_network;

DROP USER IF EXISTS 'admin_user'@'localhost';
DROP USER IF EXISTS 'hospital_user'@'localhost';
DROP USER IF EXISTS 'donor_user'@'localhost';

CREATE USER 'admin_user'@'localhost'    IDENTIFIED BY 'Admin@123';
CREATE USER 'hospital_user'@'localhost' IDENTIFIED BY 'Hosp@123';
CREATE USER 'donor_user'@'localhost'    IDENTIFIED BY 'Donor@123';


GRANT ALL PRIVILEGES ON donor_network.* TO 'admin_user'@'localhost';

GRANT SELECT ON donor_network.v_pending_requests TO 'hospital_user'@'localhost';
GRANT SELECT ON donor_network.v_match_report     TO 'hospital_user'@'localhost';
GRANT SELECT ON donor_network.Hospitals          TO 'hospital_user'@'localhost';
GRANT SELECT, INSERT ON donor_network.Recipients       TO 'hospital_user'@'localhost';
GRANT SELECT, INSERT ON donor_network.DonationRequests TO 'hospital_user'@'localhost';
GRANT EXECUTE ON PROCEDURE donor_network.sp_find_compatible TO 'hospital_user'@'localhost';
GRANT EXECUTE ON PROCEDURE donor_network.sp_match_request   TO 'hospital_user'@'localhost';

GRANT SELECT ON donor_network.v_available_donors TO 'donor_user'@'localhost';
GRANT INSERT ON donor_network.Donors TO 'donor_user'@'localhost';
GRANT SELECT (donor_id, availability), UPDATE (availability)
      ON donor_network.Donors TO 'donor_user'@'localhost';


SHOW GRANTS FOR 'admin_user'@'localhost';
SHOW GRANTS FOR 'hospital_user'@'localhost';
SHOW GRANTS FOR 'donor_user'@'localhost';

REVOKE INSERT ON donor_network.Donors FROM 'donor_user'@'localhost';
SHOW GRANTS FOR 'donor_user'@'localhost';

GRANT INSERT ON donor_network.Donors TO 'donor_user'@'localhost';

FLUSH PRIVILEGES;

