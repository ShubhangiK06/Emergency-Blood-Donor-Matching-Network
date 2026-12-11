public final class BloodGroup {

    public static final String[] GROUPS = {"A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"};

    private static final boolean[][] CAN_GIVE = {
        {true,  false, false, false, true,  false, false, false},
        {true,  true,  false, false, true,  true,  false, false},
        {false, false, true,  false, true,  false, false, false},
        {false, false, true,  true,  true,  true,  false, false},
        {false, false, false, false, true,  false, false, false},
        {false, false, false, false, true,  true,  false, false},
        {true,  false, true,  false, true,  false, true,  false},
        {true,  true,  true,  true,  true,  true,  true,  true}
    };

    private BloodGroup() { }

    private static int indexOf(String group) {
        for (int i = 0; i < GROUPS.length; i++) {
            if (GROUPS[i].equals(group)) {
                return i;
            }
        }
        return -1;
    }

    public static boolean isValid(String group) {
        return indexOf(group) != -1;
    }

    public static boolean canDonateTo(String donorGroup, String recipientGroup) {
        int d = indexOf(donorGroup);
        int r = indexOf(recipientGroup);
        if (d == -1 || r == -1) {
            return false;
        }
        return CAN_GIVE[d][r];
    }
}
