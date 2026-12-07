// Mention IA : aide de Claude

import jwt from "jsonwebtoken";

// En secondes. L'app redemande un token toutes les 15 s, donc il y a de la marge
export const QR_TOKEN_LIFETIME = 30;

export const signQrToken = ({ticket_id}) => {
    return jwt.sign({}, process.env.QR_SECRET, {
        subject: String(ticket_id),
        expiresIn: QR_TOKEN_LIFETIME
    });
};

export const readQrToken = ({qr_token}) => {
    // On impose l'algo pour qu'on ne puisse pas envoyer un token avec "none"
    const {sub} = jwt.verify(qr_token, process.env.QR_SECRET, {algorithms: ["HS256"]});
    return parseInt(sub);
};
// fin d'aide de l'ia