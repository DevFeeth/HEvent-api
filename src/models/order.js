// Ce qu'on renvoie avec une commande : le code promo et les billets avec leur événement
const details = {
    promo_code: {
        select: {
            code: true
        }
    },
    ticket: {
        include: {
            ticket_type: {
                select: {
                    id: true,
                    name: true,
                    event: {
                        select: {
                            id: true,
                            name: true,
                            status: true
                        }
                    }
                }
            }
        },
        orderBy: {
            id: "asc"
        }
    }
};

export const readOrderById = async (db, {id}) => {
    return await db.orders.findUnique({
        where: {
            id: parseInt(id)
        },
        include: details
    });
};

export const readOrdersByUserId = async (db, {user_id}) => {
    return await db.orders.findMany({
        where: {
            user_id: parseInt(user_id)
        },
        include: details,
        orderBy: {
            id: "desc"
        }
    });
};

export const createOrder = async (db, {subtotal, discount_amount, status, user_id, promo_code_id}) => {
    const {id} = await db.orders.create({
        data: {
            subtotal,
            discount_amount,
            status,
            user_id,
            promo_code_id
        },
        select: {
            id: true
        }
    });
    return id;
};

// FOR UPDATE : bloque la commande jusqu'à la fin de la transaction, Prisma n'a pas de fonction pour ça
export const lockOrderById = async (db, {id}) => {
    await db.$queryRaw`SELECT id FROM orders WHERE id = ${parseInt(id)} FOR UPDATE`;
    return await db.orders.findUnique({
        where: {
            id: parseInt(id)
        }
    });
};

export const readExpiredOrderIds = async (db, {before}) => {
    const orders = await db.orders.findMany({
        where: {
            status: "PENDING",
            created_at: {lt: before}
        },
        select: {
            id: true
        }
    });
    return orders.map(order => order.id);
};

export const updatePendingOrderAmounts = async (db, {id, subtotal, discount_amount, status}) => {
    return await db.orders.updateMany({
        where: {
            id: parseInt(id),
            status: "PENDING"
        },
        data: {
            subtotal,
            discount_amount,
            status
        }
    });
};

// updateMany avec status PENDING dans le where : si la commande a déjà changé de statut, rien n'est modifié
export const changePendingOrderStatus = async (db, {id, status, total}) => {
    const {count} = await db.orders.updateMany({
        where: {
            id: parseInt(id),
            status: "PENDING",
            // Si on donne un total, ça échoue aussi quand le montant a changé depuis qu'on l'a lu
            ...(total !== undefined && {total})
        },
        data: {
            status
        }
    });
    // true si la commande a vraiment été modifiée
    return count === 1;
};
