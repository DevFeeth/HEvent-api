// Mention IA : aide pour le readEvents

import {today} from "../utils/eventDate.js";
import {pageOf, searchWhere} from "../utils/pagination.js";


// Liste avec filtres, recherche et pagination ; renvoie {items, total} pour le header X-Total-Count
export const readEvents = async (db, {status, category_name, organizer_id, search, page, limit} = {}) => {
    const where = {
        // On peut filtrer sur plusieurs statuts d'un coup
        status: Array.isArray(status) ? {in: status} : status,
        category_name,
        organizer_id,
        // La recherche regarde le nom, la catégorie et le nom de l'organisateur
        ...searchWhere(search, [
            (word) => ({name: word}),
            (word) => ({category_name: word}),
            (word) => ({users: {first_name: word}}),
            (word) => ({users: {last_name: word}})
        ])
    };
    const [events, total] = await Promise.all([
        db.events.findMany({
            where,
            include: {
                users: {select: {id: true, first_name: true, last_name: true}}
            },
            orderBy: [
                {start_date: "asc"},
                {start_time: "asc"},
                {id: "asc"}
            ],
            ...pageOf({page, limit})
        }),
        db.events.count({where})
    ]);
    // On renomme users en organizer, c'est plus clair pour le front
    return {items: events.map(({users, ...event}) => ({...event, organizer: users})), total};
};

// Les prochains événements publiés, pour l'accueil de l'app
export const readUpcomingEvents = async (db, {limit = 3} = {}) => {
    return await db.events.findMany({
        where: {
            status: "PUBLISHED",
            start_date: {gte: today()}
        },
        orderBy: [
            {start_date: "asc"},
            {start_time: "asc"},
            {id: "asc"}
        ],
        take: limit
    });
};

// Les événements à venir d'abord (du plus proche au plus loin), puis les passés (du plus récent au plus vieux)
export const readEventsByOrganizer = async (db, {organizer_id}) => {
    const [active, past] = await Promise.all([
        db.events.findMany({
            where: {
                organizer_id,
                end_date: {gte: today()}
            },
            orderBy: [
                {start_date: "asc"},
                {start_time: "asc"},
                {id: "asc"}
            ]
        }),
        db.events.findMany({
            where: {
                organizer_id,
                end_date: {lt: today()}
            },
            orderBy: [
                {start_date: "desc"},
                {start_time: "desc"},
                {id: "desc"}
            ]
        })
    ]);
    return [...active, ...past];
};

export const readEventById = async (db, {id}) => {
    return await db.events.findUnique({
        where: {
            id: parseInt(id)
        },
    });
};

// FOR UPDATE : les commandes du même événement passent une par une (pas de survente)
export const lockEventById = async (db, {id}) => {
    await db.$queryRaw`SELECT id FROM events WHERE id = ${parseInt(id)} FOR UPDATE`;
    return await db.events.findUnique({
        where: {
            id: parseInt(id)
        }
    });
};

export const createEvent = async (db, {name, description, image_url, start_date, start_time, end_date, end_time, latitude, longitude, status, category_name, organizer_id}) => {
    const {id} = await db.events.create({
        data: {
            name,
            description,
            image_url,
            start_date,
            start_time,
            end_date,
            end_time,
            latitude,
            longitude,
            status,
            category_name,
            organizer_id,
        },
        select: {
            id: true
        }
    });
    return id;
};

// Erreur si aucun champ n'est donné, sinon Prisma ferait un update vide sans rien dire
export const updateEvent = async (db, {id, ...fields}) => {
    if(Object.values(fields).every(value => value === undefined)){
        throw new Error("No field given");
    }
    return await db.events.update({
        where: {
            id: parseInt(id)
        },
        data: fields
    });
};

export const deleteEvent = async (db, {id}) => {
    return await db.events.delete({
        where: {
            id: parseInt(id)
        }
    });
};
