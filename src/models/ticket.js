// Mention IA : quelques aides de Claude pour CreateManyAndReturn & quelques syntaxes

import {today} from "../utils/eventDate.js";

// Billet avec son type, son événement, le statut de la commande et le propriétaire (sans le mot de passe)
const details = {
    ticket_type: {
        include: {
            event: true
        }
    },
    orders: {
        select: {
            status: true
        }
    },
    users: {
        select: {
            id: true,
            first_name: true,
            last_name: true,
            email: true
        }
    }
};

export const readTicketById = async (db, {id}) => {
    return await db.ticket.findUnique({
        where: {
            id: parseInt(id)
        },
        include: details
    });
};

export const readTicketsByUserId = async (db, {owner_id, upcoming = false}) => {
    return await db.ticket.findMany({
        where: {
            owner_id: parseInt(owner_id),
            // upcoming : seulement les billets des événements pas encore finis
            ...(upcoming && {ticket_type: {event: {end_date: {gte: today()}}}})
        },
        include: {
            ticket_type: {
                include: {
                    event: true
                }
            }
        },
        orderBy: [
            {ticket_type: {event: {start_date: "asc"}}},
            {ticket_type: {event: {start_time: "asc"}}},
            {id: "asc"}
        ]
    });
};

export const readTicketsByEventId = async (db, {event_id, status}) => {
    return await db.ticket.findMany({
        where: {
            status,
            ticket_type: {
                event_id: parseInt(event_id)
            }
        },
        include: {
            ticket_type: {
                select: {
                    id: true,
                    name: true
                }
            },
            users: details.users
        },
        orderBy: {
            id: "asc"
        }
    });
};

export const countActiveTicketsByEventId = async (db, {event_id}) => {
    return await db.ticket.count({
        where: {
            status: {not: "CANCELLED"},
            ticket_type: {
                event_id: parseInt(event_id)
            }
        }
    });
};

// Les billets annulés ne comptent pas : c'est ce qui libère les places
export const countActiveTicketsByTicketTypeId = async (db, {ticket_type_id}) => {
    return await db.ticket.count({
        where: {
            status: {not: "CANCELLED"},
            ticket_type_id: parseInt(ticket_type_id)
        }
    });
};

export const readValidTicketsByOrderId = async (db, {order_id}) => {
    return await db.ticket.findMany({
        where: {
            order_id: parseInt(order_id),
            status: "VALID"
        },
        select: {
            purchase_price: true
        }
    });
};

// Un billet par place achetée, créés en une seule requête
export const createTickets = async (db, {ticket_type_id, order_id, owner_id, purchase_price, quantity}) => {
    return await db.ticket.createManyAndReturn({
        data: Array.from({length: quantity}, () => ({
            purchase_price,
            ticket_type_id,
            order_id,
            owner_id
        }))
    });
};

export const cancelTicketsByOrderId = async (db, {order_id}) => {
    return await db.ticket.updateManyAndReturn({
        where: {
            order_id: parseInt(order_id),
            status: "VALID"
        },
        data: {
            status: "CANCELLED"
        }
    });
};

// Le where status VALID évite qu'un billet soit scanné deux fois en même temps
export const markTicketAsUsed = async (db, {id}) => {
    const {count} = await db.ticket.updateMany({
        where: {
            id: parseInt(id),
            status: "VALID"
        },
        data: {
            status: "USED",
            used_at: new Date()
        }
    });
    return count === 1;
};

export const cancelTicket = async (db, {id}) => {
    const {count} = await db.ticket.updateMany({
        where: {
            id: parseInt(id),
            status: "VALID"
        },
        data: {
            status: "CANCELLED"
        }
    });
    return count === 1;
};
