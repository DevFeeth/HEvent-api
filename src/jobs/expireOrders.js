// Mention IA : aide de Claude.

import {logger} from "../utils/logger.js";
import {releaseExpiredOrders} from "../controllers/order.js";

// Toutes les minutes on annule les commandes pas payées depuis 15 min
const INTERVAL_IN_MS = 60 * 1000;

// Le catch évite qu'une erreur de base fasse planter le serveur
const expireOrders = () => releaseExpiredOrders().catch(err => logger.error(err));

export const startExpireOrdersJob = () => {
    // Un premier passage au démarrage, pour les commandes qui ont expiré pendant que l'API était coupée
    expireOrders();
    setInterval(expireOrders, INTERVAL_IN_MS);
};
