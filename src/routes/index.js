/**
 * @swagger
 * components:
 *     responses:
 *        Created:
 *            description: Resource created, its id is returned
 *            content:
 *                application/json:
 *                    schema:
 *                        type: object
 *                        properties:
 *                            id:
 *                                type: integer
 *                                example: 12
 *        NotFound:
 *            description: Resource not found
 *            content:
 *                text/plain:
 *                    schema:
 *                        type: string
 *                        example: Not Found
 *        ServerError:
 *            description: Internal server error
 *            content:
 *                text/plain:
 *                    schema:
 *                        type: string
 *                        example: Internal Server Error
 *        Conflict:
 *            description: Conflict with existing data (already in use or linked to other resources)
 *            content:
 *                text/plain:
 *                    schema:
 *                        type: string
 *                        example: This value is already in use
 */

import prisma from "../database/database.js";
import {Router} from 'express';
import {default as userRouter} from "./user.js";
import {default as eventRouter} from "./event.js";
import {default as ticketTypeRouter} from "./ticketType.js";
import {default as ticketRouter} from "./ticket.js";
import {default as orderRouter} from "./order.js";
import {default as roleRouter} from "./role.js";
import {default as promoCodeRouter} from "./promoCode.js";
import {default as categoryRouter} from "./category.js";

const router = Router();

// Pour vérifier que l'API tourne ET qu'elle arrive à joindre la base (utile avec Docker)
router.get("/health", async (req, res) => {
    try {
        await prisma.$queryRaw`SELECT 1`;
        res.send({status: "ok", uptime: process.uptime()});
    } catch (err) {
        req.log.error(err);
        res.status(503).send({status: "error", database: "unreachable"});
    }
});

// Chaque ressource a son propre fichier de routes
router.use("/users", userRouter);
router.use("/events", eventRouter);
router.use("/ticket-types", ticketTypeRouter);
router.use("/tickets", ticketRouter);
router.use("/orders", orderRouter);
router.use("/roles", roleRouter);
router.use("/categories", categoryRouter);
router.use("/promo-codes", promoCodeRouter);

export default router;