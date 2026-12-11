public class Match {

    private final DonationRequest request;
    private final Donor donor;
    private final String matchedAt;

    public Match(DonationRequest request, Donor donor, String matchedAt) {
        this.request = request;
        this.donor = donor;
        this.matchedAt = matchedAt;
    }

    public DonationRequest getRequest() {
        return request;
    }

    public Donor getDonor() {
        return donor;
    }

    public String getMatchedAt() {
        return matchedAt;
    }

    public String toString() {
        return "Request #" + request.getRequestId() + " (" + request.getRequestType()
                + ") -> Donor #" + donor.getId() + " " + donor.getName()
                + " [" + donor.getBloodGroup() + "] at " + matchedAt;
    }
}
