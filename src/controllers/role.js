/**
 * @swagger
 * components:
 *     schemas:
 *         Role:
 *             type: object
 *             properties:
 *                 name:
 *                     type: string
 *                     example: ORGANIZER
 *                 label:
 *                     type: string
 *                     example: Organisateur
 *                 user_count:
 *                     type: integer
 *                     description: Number of users with this role (in the list only)
 *                     example: 5
 *     responses:
 *         RoleAdded:
 *             description: Role created, its name is returned
 *             content:
 *                 application/json:
 *                     schema:
 *                         type: object
 *                         properties:
 *                             name:
 *                                 type: string
 *                                 example: ORGANIZER
 */

import * as roleModel from "../models/role.js";
import prisma from "../database/database.js";
import {sendError} from "../utils/sendError.js";

// Toute l'appli repose sur ces trois rôles (droits, inscription), on ne peut pas les supprimer
const baseRole = ["ADMIN", "USER","ORGANIZER"];

export const getRoles = async (req, res) => {
    try {
        const {items, total} = await roleModel.readRoles(prisma, req.val);
        res.set("X-Total-Count", total).send(items);
    } catch (err) {
        sendError(req, res, err);
    }
};

export const addRole = async (req, res) => {
    try {
        const name = await roleModel.createRole(prisma, req.val);
        res.status(201).json({name});
    } catch (err) {
        sendError(req, res, err);
    }
};

export const updateRole = async (req, res) => {
    try {
        await roleModel.updateRole(prisma, req.val);
        res.sendStatus(204);
    } catch (err) {
        sendError(req, res, err);
    }
};

export const deleteRole = async (req, res) => {
    try {
        if(baseRole.includes(req.val.name)){
            return res.status(409).send("Base roles cannot be deleted");
        }
        // Un rôle encore attribué à quelqu'un ne peut pas être supprimé (P2003 -> 409)
        await roleModel.deleteRole(prisma, req.val);
        res.sendStatus(204);
    } catch (err) {
        sendError(req, res, err);
    }
};