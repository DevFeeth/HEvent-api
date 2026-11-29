import jwt from "jsonwebtoken";

// Le rôle est dans le token mais checkJWT le relit quand même en base
export const signSessionToken = ({id, role}) => {
    return jwt.sign({id, role}, process.env.JWT_SECRET, {expiresIn: "24h"});
};
