import java.sql.SQLException;

public class HospitalThread extends Thread {

    private final MatchingService service;
    private final DonationRequest request;
    private final boolean safe;
    private final long delayMillis;

    private Match result = null;
    private String outcome = "not run yet";
    private boolean collided = false;

    public HospitalThread(String name, MatchingService service, DonationRequest request,
                          boolean safe, long delayMillis) {
        super(name);
        this.service = service;
        this.request = request;
        this.safe = safe;
        this.delayMillis = delayMillis;
        if (request.getRecipient().isUrgent()) {
            setPriority(Thread.MAX_PRIORITY);
        }
    }

    public void run() {
        try {
            if (safe) {
                result = service.matchRequest(request);
            } else {
                result = service.matchRequestUnsafe(request, delayMillis);
            }
            outcome = "MATCHED with donor #" + result.getDonor().getId() + " "
                    + result.getDonor().getName() + " [" + result.getDonor().getBloodGroup() + "]";
        } catch (DonorUnavailableException e) {
            collided = true;
            outcome = "COLLISION - " + e.getMessage();
        } catch (NoCompatibleDonorException e) {
            outcome = "NO DONOR - " + e.getMessage();
        } catch (IncompatibleMatchException e) {
            outcome = "INCOMPATIBLE - " + e.getMessage();
        } catch (InvalidRequestException e) {
            outcome = "ERROR - " + e.getMessage();
        } catch (SQLException e) {
            outcome = "DATABASE ERROR - " + e.getMessage();
        } catch (InterruptedException e) {
            outcome = "INTERRUPTED";
        }
    }

    public Match getResult() {
        return result;
    }

    public String getOutcome() {
        return outcome;
    }

    public boolean isCollision() {
        return collided;
    }

    public DonationRequest getRequest() {
        return request;
    }
}
