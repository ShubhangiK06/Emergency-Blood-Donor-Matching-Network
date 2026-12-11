public class Donor extends Person {

    public static final String AVAILABLE   = "AVAILABLE";
    public static final String RESERVED    = "RESERVED";
    public static final String UNAVAILABLE = "UNAVAILABLE";

    private String bloodGroup;
    private String availability;

    public Donor(int id, String name, int age, String city, String bloodGroup)
            throws InvalidBloodGroupException {
        this(id, name, age, city, bloodGroup, AVAILABLE);
    }

    public Donor(int id, String name, int age, String city, String bloodGroup, String availability)
            throws InvalidBloodGroupException {
        super(id, name, age, city);
        if (age < 18 || age > 65) {
            throw new InvalidRequestException("Donor age must be between 18 and 65");
        }
        if (!BloodGroup.isValid(bloodGroup)) {
            throw new InvalidBloodGroupException(bloodGroup);
        }
        this.bloodGroup = bloodGroup;
        this.availability = availability;
    }

    public String getBloodGroup() {
        return bloodGroup;
    }

    public String getAvailability() {
        return availability;
    }

    public boolean isAvailable() {
        return availability.equals(AVAILABLE);
    }

    public void reserve() throws DonorUnavailableException {
        if (!isAvailable()) {
            throw new DonorUnavailableException(getName() + " is not available (" + availability + ")");
        }
        availability = RESERVED;
    }

    public void release() {
        availability = AVAILABLE;
    }

    public String getDonationType() {
        return "BLOOD";
    }

    public String getOrganType() {
        return null;
    }

    public String getRole() {
        return "DONOR";
    }

    public String describe() {
        return basicInfo() + " | " + bloodGroup + " | " + getDonationType()
                + " | " + availability;
    }
}

class OrganDonor extends Donor {

    private String organType;

    public OrganDonor(int id, String name, int age, String city, String bloodGroup, String organType)
            throws InvalidBloodGroupException {
        super(id, name, age, city, bloodGroup);
        this.organType = organType;
    }

    public OrganDonor(int id, String name, int age, String city, String bloodGroup,
                      String organType, String availability) throws InvalidBloodGroupException {
        super(id, name, age, city, bloodGroup, availability);
        this.organType = organType;
    }

    public String getDonationType() {
        return "ORGAN";
    }

    public String getOrganType() {
        return organType;
    }

    public String describe() {
        return super.describe() + " (" + organType + ")";
    }
}
