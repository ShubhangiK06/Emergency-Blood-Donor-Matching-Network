public abstract class Person {

    private final int id;
    private String name;
    private int age;
    protected String city;

    public Person() {
        this(0, "Unknown", 18, "Unknown");
    }

    public Person(int id, String name, int age, String city) {
        this.id = id;
        this.name = name;
        this.age = age;
        this.city = city;
    }

    public final int getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public int getAge() {
        return age;
    }

    public String getCity() {
        return city;
    }

    public void setCity(String city) {
        this.city = city;
    }

    String initials() {
        String result = "";
        for (int i = 0; i < name.length(); i++) {
            if (i == 0 || name.charAt(i - 1) == ' ') {
                result = result + Character.toUpperCase(name.charAt(i));
            }
        }
        return result;
    }

    public abstract String getRole();

    protected String basicInfo() {
        return "#" + id + " " + name + ", age " + age + ", " + city;
    }

    public abstract String describe();

    public String toString() {
        return getRole() + ": " + describe();
    }
}
