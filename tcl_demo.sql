USE donor_network;

SELECT donor_id, name, availability FROM Donors WHERE donor_id = 51;


START TRANSACTION;
UPDATE Donors SET availability = 'RESERVED' WHERE donor_id = 51;
SELECT donor_id, availability FROM Donors WHERE donor_id = 51;   
ROLLBACK;
SELECT donor_id, availability FROM Donors WHERE donor_id = 51;   

START TRANSACTION;
UPDATE Donors SET availability = 'RESERVED' WHERE donor_id = 51;   
SAVEPOINT donor_reserved;
UPDATE Donors SET city = 'Puri' WHERE donor_id = 51;               
SELECT donor_id, availability, city FROM Donors WHERE donor_id = 51;
ROLLBACK TO donor_reserved;                                        
SELECT donor_id, availability, city FROM Donors WHERE donor_id = 51;  
ROLLBACK;                                                          
SELECT donor_id, availability, city FROM Donors WHERE donor_id = 51;  



START TRANSACTION;
UPDATE Donors SET availability = 'UNAVAILABLE' WHERE donor_id = 51;
COMMIT;                                                            
SELECT donor_id, availability FROM Donors WHERE donor_id = 51;    

START TRANSACTION;
UPDATE Donors SET availability = 'AVAILABLE' WHERE donor_id = 51;
COMMIT;
SELECT donor_id, availability FROM Donors WHERE donor_id = 51;



START TRANSACTION;
INSERT INTO DonationRequests (recipient_id, request_type) VALUES (51, 'BLOOD');
SELECT log_id, event_type, message FROM ActivityLog ORDER BY log_id DESC LIMIT 2;
ROLLBACK;


INSERT INTO Matches (request_id, donor_id) VALUES (20, 1);

CALL sp_find_compatible(20);


CALL sp_match_request(20, @donor, @msg);
SELECT @donor AS donor_id, @msg AS result;

SELECT donor_id, name, availability FROM Donors WHERE donor_id = @donor;      
SELECT request_id, status FROM DonationRequests WHERE request_id = 20;        
SELECT * FROM Matches WHERE request_id = 20;                                  
SELECT event_type, message FROM ActivityLog ORDER BY log_id DESC LIMIT 1;     

CALL sp_match_request(20, @donor, @msg);
SELECT @donor AS donor_id, @msg AS result;                                    

CALL sp_match_request(9999, @donor, @msg);
SELECT @donor AS donor_id, @msg AS result;                                    
