// Mention IA : aide de Claude, pour la transaction de création et de remboursement d'une commande.

/**
 * @swagger
 * components:
 *     schemas:
 *         Order:
 *             type: object
 *             properties:
 *                 id:
 *                     type: integer
 *                     example: 7
 *                 subtotal:
 *                     type: string
 *                     description: Decimal number returned as a string
 *                     example: "100"
 *                 discount_amount:
 *                     type: string
 *                     description: Decimal number returned as a string
 *                     example: "10"
 *                 total:
 *                     type: string
 *                     description: Decimal number returned as a string
 *                     example: "90"
 *                 status:
 *                     type: string
 *                     enum: [PENDING, PAID, CANCELLED, REFUNDED]
 *                 created_at:
 *                     type: string
 *                     format: date-time
 *                 user_id:
 *                     type: integer
 *                     example: 1
 *                 promo_code_id:
 *                     type: integer
 *                     nullable: true
 *                     example: 3
 *                 promo_code:
 *                     type: object
 *                     nullable: true
 *                     properties:
 *                         code:
 *                             type: string
 *                             example: CHRISTMAS10
 *                 ticket:
 *                     type: array
 *                     items:
 *                         allOf:
 *                             - $ref: '#/components/schemas/Ticket'
 *                             - type: object
 *                               properties:
 *                                   ticket_type:
 *                                       type: object
 *                                       properties:
 *                                           id:
 *                                               type: integer
 *                                               example: 4
 *                                           name:
 *                                               type: string
 *                                               example: VIP
 *                                           event:
 *                                               type: object
 *                                               properties:
 *                                                   id:
 *                                                       type: integer
 *                                                       example: 2
 *                                                   name:
 *                                                       type: string
 *                                                       example: Festival
 *                                                   status:
 *                                                       type: string
 *                                                       enum: [DRAFT, PUBLISHED, CANCELLED, FINISHED]
 */

import prisma from "../database/database.js";
import * as orderModel from "../models/order.js";
import * as ticketModel from "../models/ticket.js";
import * as ticketTypeModel from "../models/ticketType.js";
import * as eventModel from "../models/event.js";
import * as promoCodeModel from "../models/promoCode.js";
import * as userModel from "../models/user.js";
import {createPaymentIntent} from "../utils/fakeStripe.js";
import {hash} from "../utils/hash.js";
import {signSessionToken} from "../utils/sessionToken.js";
import {sendError} from "../utils/sendError.js";
import {today} from "../utils/eventDate.js";

// Le plus gros montant que la colonne Decimal(10,2) peut stocker
const MAX_AMOUNT_IN_CENTS = 9999999999;
// Une commande pas payée au bout de 15 min est annulée et ses places sont libérées
const ORDER_LIFETIME_IN_MS = 15 * 60 * 1000;
// Les verrous peuvent faire attendre une transaction, on laisse un peu plus de marge que le défaut de Prisma
const TRANSACTION_OPTIONS = {maxWait: 10000, timeout: 15000};

// On la lance dans la transaction pour tout annuler, et on la rattrape dans le controller pour renvoyer le bon code
class OrderRefusal extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

// On calcule tout en centimes (entiers) pour éviter les erreurs d'arrondi des nombres à virgule
const toCents = (amount) => Math.round(Number(amount) * 100);
const toEuros = (cents) => cents / 100;

const discountInCents = async (tx, {code, event_id, subtotal}) => {
    // Verrou sur le code : deux commandes en même temps ne peuvent pas dépasser max_uses
    const promoCode = await promoCodeModel.lockPromoCodeByCode(tx, {code});
    const now = new Date();
    if(!promoCode || promoCode.event_id !== event_id || !promoCode.is_active || now < promoCode.start_at || now > promoCode.end_at){
        throw new OrderRefusal(400, "This promo code is not valid");
    }
    if(subtotal < toCents(promoCode.min_order_amount)){
        throw new OrderRefusal(400, "The order amount is too low for this promo code");
    }
    if(promoCode.max_uses !== null && await promoCodeModel.countPromoCodeUses(tx, {id: promoCode.id}) >= promoCode.max_uses){
        throw new OrderRefusal(409, "This promo code has reached its usage limit");
    }
    const discount = promoCode.discount_type === "PERCENTAGE"
        ? Math.round(subtotal * Number(promoCode.discount_value) / 100)
        : toCents(promoCode.discount_value);
    // Une réduction fixe ne peut pas rendre le total négatif
    return {id: promoCode.id, discount: Math.min(discount, subtotal)};
};

// Tout se fait dans la même transaction : si un type de billet est complet, rien n'est créé
const createOrderWithTickets = async (tx, {items, promo_code, user_id}) => {
    // Toujours le même ordre, pour que deux commandes ne se bloquent pas l'une l'autre (deadlock)
    const sortedItems = items.toSorted((a, b) => a.ticket_type_id - b.ticket_type_id);
    const ticketTypes = await ticketTypeModel.readTicketTypesByIds(tx, {ids: sortedItems.map(item => item.ticket_type_id)});
    if(ticketTypes.length !== sortedItems.length){
        throw new OrderRefusal(400, "A ticket type does not exist");
    }
    if(new Set(ticketTypes.map(ticketType => ticketType.event_id)).size !== 1){
        throw new OrderRefusal(400, "All the tickets of an order must belong to the same event");
    }

    // On verrouille l'événement : les commandes du même événement passent une par une, donc pas de survente
    const event = await eventModel.lockEventById(tx, {id: ticketTypes[0].event_id});
    if(event.status !== "PUBLISHED" || event.end_date < today()){
        throw new OrderRefusal(409, "This event is not open for sale");
    }
    const priceOf = (ticket_type_id) => toCents(ticketTypes.find(ticketType => ticketType.id === ticket_type_id).price);
    const subtotal = sortedItems.reduce((sum, item) => sum + priceOf(item.ticket_type_id) * item.quantity, 0);
    if(subtotal > MAX_AMOUNT_IN_CENTS){
        throw new OrderRefusal(400, "The order amount is too high");
    }

    const promo = promo_code
        ? await discountInCents(tx, {code: promo_code, event_id: event.id, subtotal})
        : {id: undefined, discount: 0};
    const total = subtotal - promo.discount;

    const orderId = await orderModel.createOrder(tx, {
        subtotal: toEuros(subtotal),
        discount_amount: toEuros(promo.discount),
        // Une commande gratuite n'a rien à payer, elle est directement payée
        status: total === 0 ? "PAID" : "PENDING",
        user_id,
        promo_code_id: promo.id
    });

    for(const {ticket_type_id, quantity} of sortedItems){
        const ticketType = ticketTypes.find(t => t.id === ticket_type_id);
        const sold = await ticketModel.countActiveTicketsByTicketTypeId(tx, {ticket_type_id});
        if(sold + quantity > ticketType.available_quantity){
            throw new OrderRefusal(409, "Not enough tickets available");
        }
        // Le prix payé garde la réduction répartie sur chaque billet, ça sert si on annule un seul billet
        await ticketModel.createTickets(tx, {
            ticket_type_id,
            order_id: orderId,
            owner_id: user_id,
            purchase_price: toEuros(subtotal === 0 ? 0 : Math.round(priceOf(ticket_type_id) * total / subtotal)),
            quantity
        });
    }
    return orderId;
};

const cancelPendingOrder = async (tx, {id}) => {
    if(!await orderModel.changePendingOrderStatus(tx, {id, status: "CANCELLED"})){
        return false;
    }
    // Les billets annulés ne comptent plus comme vendus, donc les places se libèrent toutes seules
    await ticketModel.cancelTicketsByOrderId(tx, {order_id: id});
    return true;
};

// Appelée chaque minute par le job expireOrders
export const releaseExpiredOrders = async () => {
    const ids = await orderModel.readExpiredOrderIds(prisma, {before: new Date(Date.now() - ORDER_LIFETIME_IN_MS)});
    for(const id of ids){
        await prisma.$transaction(tx => cancelPendingOrder(tx, {id}));
    }
    return ids.length;
};

// Quand on annule un billet d'une commande pas encore payée, on recalcule les montants pour que la personne paie le bon prix
export const syncPendingOrderAmounts = async (tx, {id}) => {
    const order = await orderModel.readOrderById(tx, {id});
    if(order.status !== "PENDING"){
        return;
    }
    const tickets = await ticketModel.readValidTicketsByOrderId(tx, {order_id: id});
    // Plus aucun billet : la commande n'a plus de raison d'exister
    if(tickets.length === 0){
        await orderModel.changePendingOrderStatus(tx, {id, status: "CANCELLED"});
        return;
    }
    const total = tickets.reduce((sum, ticket) => sum + toCents(ticket.purchase_price), 0);
    // La réduction baisse dans la même proportion que le total
    const discount = Math.round(toCents(order.discount_amount) * total / toCents(order.total));
    await orderModel.updatePendingOrderAmounts(tx, {
        id,
        subtotal: toEuros(total + discount),
        discount_amount: toEuros(discount),
        status: total === 0 ? "PAID" : "PENDING"
    });
};

export const getMyOrders = async (req, res) => {
    try {
        const orders = await orderModel.readOrdersByUserId(prisma, {user_id: req.session.id});
        res.send(orders);
    } catch (err) {
        sendError(req, res, err);
    }
};

export const getOrderById = async (req, res) => {
    try {
        const order = await orderModel.readOrderById(prisma, {id: req.val.id});
        if(!order){
            return res.sendStatus(404);
        }
        if(order.user_id !== req.session.id && req.session.role !== "ADMIN"){
            return res.sendStatus(403);
        }
        res.send(order);
    } catch (err) {
        sendError(req, res, err);
    }
};

export const addOrder = async (req, res) => {
    try {
        const id = await prisma.$transaction(tx => createOrderWithTickets(tx, {...req.val, user_id: req.session.id}), TRANSACTION_OPTIONS);
        const order = await orderModel.readOrderById(prisma, {id});
        res.status(201).send(order);
    } catch (err) {
        if(err instanceof OrderRefusal){
            return res.status(err.status).send(err.message);
        }
        sendError(req, res, err);
    }
};

// Achat sans compte : on crée le compte et la commande dans la même transaction, et on renvoie un token pour la suite
export const addGuestOrder = async (req, res) => {
    try {
        const {user: {password, ...fields}, items, promo_code} = req.val;
        const password_hash = await hash(password);
        const {user_id, order_id} = await prisma.$transaction(async (tx) => {
            const user_id = await userModel.createUser(tx, {...fields, password_hash});
            const order_id = await createOrderWithTickets(tx, {items, promo_code, user_id});
            return {user_id, order_id};
        }, TRANSACTION_OPTIONS);
        const order = await orderModel.readOrderById(prisma, {id: order_id});
        res.status(201).send({
            token: signSessionToken({id: user_id, role: "USER"}),
            order
        });
    } catch (err) {
        if(err instanceof OrderRefusal){
            return res.status(err.status).send(err.message);
        }
        // P2002 = email déjà pris : on lui dit de se connecter plutôt qu'un message générique
        if(err.code === "P2002"){
            return res.status(409).send("An account already exists with this email, please log in");
        }
        sendError(req, res, err);
    }
};

export const payOrder = async (req, res) => {
    try {
        const order = await orderModel.readOrderById(prisma, {id: req.val.id});
        if(!order){
            return res.sendStatus(404);
        }
        if(order.user_id !== req.session.id){
            return res.sendStatus(403);
        }
        if(order.status !== "PENDING"){
            return res.status(409).send("Only a pending order can be paid");
        }
        // Le job tourne seulement chaque minute, donc on revérifie ici qu'elle n'a pas expiré entre-temps
        if(Date.now() - order.created_at.getTime() > ORDER_LIFETIME_IN_MS){
            return res.status(409).send("This order has expired");
        }
        if(order.ticket.every(ticket => ticket.ticket_type.event.status !== "PUBLISHED")){
            return res.status(409).send("This event is not open for sale");
        }
        // Faux Stripe (utils/fakeStripe.js) : pm_card_visa passe, pm_card_chargeDeclined est refusée
        const payment = await createPaymentIntent({
            amount: toCents(order.total),
            currency: "eur",
            payment_method: req.val.payment_method
        });
        if(payment.status !== "succeeded"){
            return res.status(402).send("The payment was declined, the order is still pending");
        }
        // Ne passe que si la commande est toujours PENDING avec le même total : si un billet a été annulé pendant le paiement, ça échoue
        if(!await orderModel.changePendingOrderStatus(prisma, {id: order.id, status: "PAID", total: order.total})){
            return res.status(409).send("Only a pending order can be paid");
        }
        res.send(await orderModel.readOrderById(prisma, {id: order.id}));
    } catch (err) {
        sendError(req, res, err);
    }
};

export const cancelOrder = async (req, res) => {
    try {
        const order = await orderModel.readOrderById(prisma, {id: req.val.id});
        if(!order){
            return res.sendStatus(404);
        }
        if(order.user_id !== req.session.id && req.session.role !== "ADMIN"){
            return res.sendStatus(403);
        }
        const cancelled = await prisma.$transaction(tx => cancelPendingOrder(tx, {id: order.id}));
        if(!cancelled){
            return res.status(409).send("Only a pending order can be cancelled");
        }
        res.sendStatus(204);
    } catch (err) {
        sendError(req, res, err);
    }
};
