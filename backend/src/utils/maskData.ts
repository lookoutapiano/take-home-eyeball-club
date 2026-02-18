export const maskPhone = (phone: string): string => {
    if (!phone || phone.length < 4) {
        return "****";
    }
    const lastFourDigits = phone.slice(-4);
    const maskedLength = phone.length - 4;
    return "*".repeat(maskedLength) + lastFourDigits;
};

export const maskName = (firstName: string): string => {
    if (!firstName || firstName.length === 0) {
        return "";
    }
    return firstName.charAt(0).toUpperCase() + ".";
};
