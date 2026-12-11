public class Recipient extends Person {

    private String bloodGroup;
    private int urgencyLevel;
    private Hospital hospital;

    public Recipient(int id, String name, int age, String city, String bloodGroup,
                     int urgencyLevel, Hospital hospital) throws InvalidBloodGroupException {
        super(id, name, age, city);
        if (!BloodGroup.isValid(bloodGroup)) {
            throw new InvalidBloodGroupException(bloodGroup);
        }
        if (urgencyLevel < 1 || urgencyLevel > 5) {
            throw new InvalidRequestException("Urgency level must be between 1 and 5");
        }
        this.bloodGroup = bloodGroup;
        this.urgencyLevel = urgencyLevel;
        this.hospital = hospital;
    }

    public String getBloodGroup() {
        return bloodGroup;
    }

    public int getUrgencyLevel() {
        return urgencyLevel;
    }

    public Hospital getHospital() {
        return hospital;
    }

    public boolean isUrgent() {
        return urgencyLevel >= 4;
    }

    public String getRole() {
        return "RECIPIENT";
    }

    public String describe() {
        return basicInfo() + " | needs " + bloodGroup + " | urgency " + urgencyLevel
                + " | " + hospital.getName();
    }
}
