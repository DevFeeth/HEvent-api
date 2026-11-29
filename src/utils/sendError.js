// Transforme les codes d'erreur Prisma en vrais codes HTTP, au lieu de tout renvoyer en 500
const statusFor = (err, method) => {
    switch(err.code){
        case "P2002":
            return [409, "This value is already in use"];
        // Clé étrangère : sur un DELETE c'est que des données en dépendent, sinon c'est un id qui n'existe pas
        case "P2003":
            return method === "DELETE"
                ? [409, "Cannot delete: other data is linked to it"]
                : [400, "Referenced resource does not exist"];
        case "P2039":
            return [400, "Inconsistent data"];
        case "P2020":
            return [400, "A value is out of range"];
        case "P2025":
            return [404, "Resource not found"];
        default:
            return [500, "Internal server error"];
    }
};

export const sendError = (req, res, err) => {
    const [status, message] = statusFor(err, req.method);
    // Les 500 sont de vrais bugs, on log toute l'erreur ; les autres c'est juste un warning
    if(status === 500){
        req.log.error(err);
    } else {
        req.log.warn(`${status} ${err.code} : ${message}`);
    }
    res.status(status).send(message);
};