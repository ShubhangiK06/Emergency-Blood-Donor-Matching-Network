public abstract class DonationRequest {

    public static final String PENDING   = "PENDING";
    public static final String MATCHED   = "MATCHED";
    public static final String CANCELLED = "CANCELLED";
    public static final String EXPIRED   = "EXPIRED";

    private final int requestId;
    private final Recipient recipient;
    private String status;

    public DonationRequest(int requestId, Recipient recipient) {
        this(requestId, recipient, PENDING);
    }

    public DonationRequest(int requestId, Recipient recipient, String status) {
        this.requestId = requestId;
        this.recipient = recipient;
        this.status = status;
    }

    public int getRequestId() {
        return requestId;
    }

    public Recipient getRecipient() {
        return recipient;
    }

    public String getStatus() {
        return status;
    }

    public abstract String getRequestType();
    public abstract boolean checkCompatibility(Donor donor);

    public boolean checkCompatibility(String donorBloodGroup) {
        return BloodGroup.canDonateTo(donorBloodGroup, recipient.getBloodGroup());
    }

    public String getOrganNeeded() {
        return null;
    }

    public void markMatched() {
        if (!status.equals(PENDING)) {
            throw new InvalidRequestException("Request " + requestId + " is not pending");
        }
        status = MATCHED;
    }

    public String toString() {
        return "Request #" + requestId + " (" + getRequestType() + ") for "
                + recipient.getName() + " [" + status + "]";
    }
}

class BloodRequest extends DonationRequest {

    public BloodRequest(int requestId, Recipient recipient) {
        super(requestId, recipient);
    }

    public BloodRequest(int requestId, Recipient recipient, String status) {
        super(requestId, recipient, status);
    }

    public String getRequestType() {
        return "BLOOD";
    }

    public boolean checkCompatibility(Donor donor) {
        return donor.getDonationType().equals("BLOOD")
                && checkCompatibility(donor.getBloodGroup());
    }
}

class OrganRequest extends DonationRequest {

    private String organNeeded;

    public OrganRequest(int requestId, Recipient recipient, String organNeeded) {
        super(requestId, recipient);
        this.organNeeded = organNeeded;
    }

    public OrganRequest(int requestId, Recipient recipient, String organNeeded, String status) {
        super(requestId, recipient, status);
        this.organNeeded = organNeeded;
    }

    public String getRequestType() {
        return "ORGAN";
    }

    public String getOrganNeeded() {
        return organNeeded;
    }

    public boolean checkCompatibility(Donor donor) {
        return donor.getDonationType().equals("ORGAN")
                && organNeeded.equals(donor.getOrganType())
                && checkCompatibility(donor.getBloodGroup());
    }

    public String toString() {
        return super.toString() + " needs " + organNeeded;
    }
}
