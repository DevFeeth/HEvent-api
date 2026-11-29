const TIME_ZONE = "Europe/Brussels";

// La date du jour en Belgique : en UTC, entre minuit et 1-2h du matin on serait encore la veille
export const today = () => new Date(new Intl.DateTimeFormat("en-CA", {timeZone: TIME_ZONE}).format(new Date()));
