interface Notifiable {
    void sendAlert(String message);
}

public class Hospital implements Notifiable {

    private int id;
    private String name;
    private String city;
    private int alertsReceived;

    public Hospital() {
        this(0, "Unknown Hospital", "Unknown");
    }

    public Hospital(int id, String name, String city) {
        this.id = id;
        this.name = name;
        this.city = city;
        this.alertsReceived = 0;
    }

    public int getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getCity() {
        return city;
    }

    public int getAlertsReceived() {
        return alertsReceived;
    }

    public synchronized void sendAlert(String message) {
        alertsReceived++;
        System.out.println("   [ALERT -> " + name + "] " + message);
    }

    public String toString() {
        return name + " (" + city + ")";
    }
}
