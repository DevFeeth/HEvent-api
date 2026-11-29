// Mention IA : fichier réalisé avec l'aide de Claude.
// Il nous a servi de modèle pour écrire les autres models.

import {pageOf, searchWhere} from "../utils/pagination.js";

// Liste avec filtres, recherche et pagination ; on ne renvoie jamais le hash du mot de passe
export const readUsers = async (db, {role_name, is_active, search, page, limit} = {}) => {
    const where = {
        role_name,
        is_active,
        ...searchWhere(search, [
            (word) => ({first_name: word}),
            (word) => ({last_name: word}),
            (word) => ({email: word}),
            (word) => ({city: word})
        ])
    };
    const [items, total] = await Promise.all([
        db.users.findMany({
            where,
            omit: {
                password_hash: true
            },
            orderBy: [
                {created_at: "desc"},
                {id: "desc"}
            ],
            ...pageOf({page, limit})
        }),
        db.users.count({where})
    ]);
    return {items, total};
};

export const readUserById = async (db, {id}) => {
    return await db.users.findUnique({
        where: {
            id: parseInt(id)
        },
        omit: {
            password_hash: true
        }
    });
};

// Juste ce qu'il faut pour checkJWT : on relit le rôle en base à chaque requête au cas où un admin l'a changé
export const readUserSession = async (db, {id}) => {
    return await db.users.findUnique({
        where: {
            id: parseInt(id)
        },
        select: {
            id: true,
            role_name: true,
            is_active: true
        }
    });
};

// Ici on garde le hash, c'est pour la connexion
export const readUserByEmail = async (db, {email}) => {
    return await db.users.findUnique({
        where: {
            email
        }
    });
};

export const createUser = async (db, {email, first_name, last_name, password_hash, address, postal_code, city}) => {
    const {id} = await db.users.create({
        data: {
            email,
            first_name,
            last_name,
            password_hash,
            address,
            postal_code,
            city
        },
        select: {
            id: true
        }
    });
    return id;
};

export const updateUser = async (db, {id, ...fields}) => {
    if(Object.values(fields).every(value => value === undefined)){
        throw new Error("No field given");
    }
    return await db.users.update({
        where: {
            id: parseInt(id)
        },
        data: fields
    });
};

export const deleteUser = async (db, {id}) => {
    return await db.users.delete({
        where: {
            id: parseInt(id)
        }
    });
};
