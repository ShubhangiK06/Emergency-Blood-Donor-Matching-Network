class InvalidBloodGroupException extends Exception {
    public InvalidBloodGroupException(String group) {
        super("Invalid blood group: " + group);
    }
}

class InvalidRequestException extends RuntimeException {
    public InvalidRequestException(String message) {
        super(message);
    }
}

class DonorUnavailableException extends Exception {
    public DonorUnavailableException(String message) {
        super(message);
    }
}

class IncompatibleMatchException extends Exception {
    public IncompatibleMatchException(String message) {
        super(message);
    }
}

class NoCompatibleDonorException extends Exception {
    public NoCompatibleDonorException(String message) {
        super(message);
    }
}
