// Mention IA : fichier réalisé avec l'aide de Claude.
// La documentation est comprises, mais pour gain de temps, l'ia en a généré la plus part.

/**
 * @swagger
 * components:
 *     schemas:
 *         UserToRegister:
 *             type: object
 *             properties:
 *                 email:
 *                     type: string
 *                     format: email
 *                     maxLength: 254
 *                 first_name:
 *                     type: string
 *                     minLength: 1
 *                     maxLength: 50
 *                 last_name:
 *                     type: string
 *                     minLength: 1
 *                     maxLength: 50
 *                 password:
 *                     type: string
 *                     format: password
 *                     minLength: 8
 *                     maxLength: 72
 *                 address:
 *                     type: string
 *                     maxLength: 255
 *                 postal_code:
 *                     type: string
 *                     maxLength: 10
 *                 city:
 *                     type: string
 *                     maxLength: 100
 *             required:
 *                 - email
 *                 - first_name
 *                 - last_name
 *                 - password
 *         UserToLogin:
 *             type: object
 *             properties:
 *                 email:
 *                     type: string
 *                     format: email
 *                 password:
 *                     type: string
 *                     format: password
 *             required:
 *                 - email
 *                 - password
 *         PasswordChange:
 *             type: object
 *             properties:
 *                 current_password:
 *                     type: string
 *                     format: password
 *                     minLength: 1
 *                     maxLength: 72
 *                 new_password:
 *                     type: string
 *                     format: password
 *                     minLength: 8
 *                     maxLength: 72
 *             required:
 *                 - current_password
 *                 - new_password
 *         MeToUpdate:
 *             type: object
 *             description: At least one field is required
 *             properties:
 *                 first_name:
 *                     type: string
 *                     minLength: 1
 *                     maxLength: 50
 *                 last_name:
 *                     type: string
 *                     minLength: 1
 *                     maxLength: 50
 *                 address:
 *                     type: string
 *                     maxLength: 255
 *                 postal_code:
 *                     type: string
 *                     maxLength: 10
 *                 city:
 *                     type: string
 *                     maxLength: 100
 *                 password:
 *                     type: string
 *                     format: password
 *                     minLength: 8
 *                     maxLength: 72
 *         UserToUpdate:
 *             description: Same fields as MeToUpdate, plus the admin-only ones (at least one field is required)
 *             allOf:
 *                 - $ref: '#/components/schemas/MeToUpdate'
 *                 - type: object
 *                   properties:
 *                       email:
 *                           type: string
 *                           format: email
 *                           maxLength: 254
 *                       is_active:
 *                           type: boolean
 *                       role_name:
 *                           type: string
 *                           example: ORGANIZER
 */

import vine from "@vinejs/vine";
import {listFields} from "./params.js";

const roleName = () => vine.string().trim().toUpperCase().maxLength(25);

const profile = {
    first_name: vine.string().trim().minLength(1).maxLength(50).optional(),
    last_name: vine.string().trim().minLength(1).maxLength(50).optional(),
    address: vine.string().trim().maxLength(255).optional(),
    postal_code: vine.string().trim().maxLength(10).optional(),
    city: vine.string().trim().maxLength(100).optional(),
    // 8 minimum (recommandation NIST), et un max pour ne pas devoir hasher un texte énorme
    password: vine.string().minLength(8).maxLength(72).optional()
};

const loginValidator = vine.create(vine.object({
    email: vine.string().trim().toLowerCase().email(),
    password: vine.string()
}));

const filterUserValidator = vine.create(vine.object({
    role_name: roleName().optional(),
    is_active: vine.boolean().optional(),
    ...listFields
}));

// Pas de role_name ici : on s'inscrit toujours en USER, seul un admin peut changer le rôle
export const registerFields = {
    email: vine.string().trim().toLowerCase().email().maxLength(254),
    first_name: vine.string().trim().minLength(1).maxLength(50),
    last_name: vine.string().trim().minLength(1).maxLength(50),
    password: vine.string().minLength(8).maxLength(72),
    address: vine.string().trim().maxLength(255).optional(),
    postal_code: vine.string().trim().maxLength(10).optional(),
    city: vine.string().trim().maxLength(100).optional()
};

const registerUserValidator = vine.create(vine.object(registerFields));

const updateUserValidator = vine.create(vine.object({
    id: vine.number().withoutDecimals().positive(),
    ...profile,
    email: vine.string().trim().toLowerCase().email().maxLength(254).optional(),
    is_active: vine.boolean().optional(),
    role_name: roleName().optional()
}));

// Pas d'email, de rôle ni de is_active : un utilisateur ne peut pas se donner plus de droits
const updateMeValidator = vine.create(vine.object({
    ...profile
}));

const changePasswordValidator = vine.create(vine.object({
    current_password: vine.string().minLength(1).maxLength(72),
    new_password: vine.string().minLength(8).maxLength(72)
}));

export const loginUser = async (req, res, next) => {
    try {
        req.val = await loginValidator.validate(req.body ?? {});
        next();
    } catch (err) {
        res.status(400).send(err.messages);
    }
};

export const filterUsers = async (req, res, next) => {
    try {
        req.val = await filterUserValidator.validate(req.query);
        next();
    } catch (err) {
        res.status(400).send(err.messages);
    }
};

export const registerUser = async (req, res, next) => {
    try {
        req.val = await registerUserValidator.validate(req.body ?? {});
        next();
    } catch (err) {
        res.status(400).send(err.messages);
    }
};

export const updateUser = async (req, res, next) => {
    try {
        req.val = await updateUserValidator.validate({...req.body, id: req.params.id});
        // 1 = juste l'id, donc rien à modifier
        if(Object.keys(req.val).length === 1){
            return res.status(400).send("No field to update");
        }
        next();
    } catch (err) {
        res.status(400).send(err.messages);
    }
};

export const updateMe = async (req, res, next) => {
    try {
        req.val = await updateMeValidator.validate(req.body ?? {});
        if(Object.keys(req.val).length === 0){
            return res.status(400).send("No field to update");
        }
        next();
    } catch (err) {
        res.status(400).send(err.messages);
    }
};

export const changePassword = async (req, res, next) => {
    try {
        req.val = await changePasswordValidator.validate(req.body ?? {});
        next();
    } catch (err) {
        res.status(400).send(err.messages);
    }
};
