import java.io.IOException;
import java.sql.SQLException;
import java.util.Scanner;

public class Main {

    private static MatchLogger logger;
    private static MatchingService service;

    public static void main(String[] args) {
        logger = new MatchLogger("match_log.txt");
        service = new MatchingService(logger);
        Scanner in = new Scanner(System.in);
        int choice = -1;

        do {
            printMenu();
            try {
                choice = Integer.parseInt(in.nextLine().trim());
            } catch (NumberFormatException e) {
                choice = -1;
            }

            try {
                switch (choice) {
                    case 1:
                        System.out.println("\n--- All Donors (from Database) ---");
                        service.printDonors(0);
                        break;
                    case 2:
                        registerDonorMenu(in);
                        break;
                    case 3:
                        System.out.println("\n--- Pending Emergency Requests ---");
                        listPending();
                        break;
                    case 4:
                        raiseRequest(in);
                        break;
                    case 5:
                        matchPending(in);
                        break;
                    case 6:
                        System.out.println("\n--- Availability & Match History Report ---");
                        service.printReport();
                        System.out.println("\nRecent Matches:");
                        service.printMatchReport(5);
                        break;
                    case 7:
                        System.out.println("\n--- File Handling: Reading match_log.txt (Character Stream: BufferedReader) ---");
                        logger.showLog();
                        System.out.println("\n--- File Handling: Creating Backup (Byte Stream: FileInputStream & FileOutputStream) ---");
                        try {
                            logger.backupTo("match_log_backup.txt");
                            System.out.println("Backup successfully written to match_log_backup.txt");
                        } catch (IOException e) {
                            System.out.println("Backup failed: " + e.getMessage());
                        }
                        break;
                    case 0:
                        System.out.println("Exiting system. Final stats: " + service.getStats());
                        break;
                    default:
                        System.out.println("Invalid selection. Please choose an option from the menu.");
                }
            } catch (SQLException e) {
                System.out.println("Database error: " + e.getMessage());
            }
        } while (choice != 0);

        in.close();
    }

    private static void printMenu() {
        System.out.println();
        System.out.println("=================================================");
        System.out.println("   EMERGENCY BLOOD & ORGAN DONOR MATCHING SYSTEM ");
        System.out.println("=================================================");
        System.out.println(" 1. View All Donors");
        System.out.println(" 2. Register a New Donor (Blood / Organ)");
        System.out.println(" 3. View Pending Requests");
        System.out.println(" 4. Raise an Emergency Request");
        System.out.println(" 5. Match a Request (Java Matching Logic)");
        System.out.println(" 6. Availability & Match History Report");
        System.out.println(" 7. File Handling Demo (Read Log & Byte-Stream Backup)");
        System.out.println(" 0. Exit");
        System.out.print("Enter choice (0-7): ");
    }

    private static String ask(Scanner in, String prompt) {
        System.out.print(prompt);
        return in.nextLine().trim();
    }

    private static void registerDonorMenu(Scanner in) throws SQLException {
        try {
            String name = ask(in, "Name: ");
            int age = Integer.parseInt(ask(in, "Age (18-65): "));
            String city = ask(in, "City: ");
            String group = ask(in, "Blood group (A+, A-, B+, B-, AB+, AB-, O+, O-): ").toUpperCase();
            String type = ask(in, "Donor type (B = Blood only, O = Organ donor): ").toUpperCase();

            Donor donor;
            if (type.equals("O")) {
                String organ = ask(in, "Organ (KIDNEY, LIVER, CORNEA, HEART, LUNG): ").toUpperCase();
                donor = new OrganDonor(0, name, age, city, group, organ);
            } else {
                donor = new Donor(0, name, age, city, group);
            }

            Donor saved = service.registerDonor(donor);
            System.out.println("Successfully registered: " + saved.describe());
        } catch (NumberFormatException e) {
            System.out.println("Error: Age must be a valid number.");
        } catch (InvalidBloodGroupException | InvalidRequestException e) {
            System.out.println("Validation Error: " + e.getMessage());
        }
    }

    private static void listPending() throws SQLException {
        DonationRequest[] pending = service.pendingRequests();
        System.out.println("Pending requests count: " + pending.length);
        for (int i = 0; i < pending.length; i++) {
            Recipient r = pending[i].getRecipient();
            String organ = pending[i].getOrganNeeded() != null ? " (" + pending[i].getOrganNeeded() + ")" : "";
            System.out.println("   #" + pending[i].getRequestId() + " [" + pending[i].getRequestType() + organ + "] "
                    + r.getName() + " | Blood: " + r.getBloodGroup() + " | Urgency: "
                    + r.getUrgencyLevel() + " | Hospital: " + r.getHospital().getName());
        }
    }

    private static void raiseRequest(Scanner in) throws SQLException {
        try {
            String name = ask(in, "Recipient name: ");
            int age = Integer.parseInt(ask(in, "Recipient age: "));
            String group = ask(in, "Recipient blood group (A+, B+, etc.): ").toUpperCase();
            int urgency = Integer.parseInt(ask(in, "Urgency level (1 = Low to 5 = Critical): "));
            int hospitalId = Integer.parseInt(ask(in, "Hospital ID (1-50): "));
            String type = ask(in, "Request type (B = Blood, O = Organ): ").toUpperCase();

            DonationRequest request;
            if (type.equals("O")) {
                String organ = ask(in, "Organ needed (KIDNEY, LIVER, CORNEA, HEART, LUNG): ").toUpperCase();
                request = service.raiseRequest(name, age, group, urgency, hospitalId, "ORGAN", organ);
            } else {
                request = service.raiseRequest(name, age, group, urgency, hospitalId, "BLOOD", null);
            }
            System.out.println("Emergency request created: " + request);
        } catch (NumberFormatException e) {
            System.out.println("Error: Age, Urgency, and Hospital ID must be numbers.");
        } catch (InvalidBloodGroupException | InvalidRequestException e) {
            System.out.println("Validation Error: " + e.getMessage());
        }
    }

    private static void matchPending(Scanner in) throws SQLException {
        listPending();
        try {
            int id = Integer.parseInt(ask(in, "Enter Request ID to match: "));
            DonationRequest request = service.findRequest(id);
            if (request == null) {
                System.out.println("No request found with ID " + id);
                return;
            }

            Match match = service.matchRequest(request);
            System.out.println("MATCH SUCCESSFUL: " + match);
        } catch (NumberFormatException e) {
            System.out.println("Error: Request ID must be a number.");
        } catch (NoCompatibleDonorException | DonorUnavailableException | IncompatibleMatchException | InvalidRequestException e) {
            System.out.println("Match Unsuccessful: " + e.getMessage());
        }
    }
}
