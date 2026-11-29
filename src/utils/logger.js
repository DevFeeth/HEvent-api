import pino from "pino";

export const logger = pino({
    // On masque le header Authorization pour ne pas écrire les tokens dans les logs
    redact: ["req.headers.authorization"]
});