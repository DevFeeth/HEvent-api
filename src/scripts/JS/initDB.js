// Lancement : npm run initDB
// Remet la base à zéro : supprime tout puis relance hEvent.sql (tables + données de démo). Utilise DATABASE_URL du .env
import "dotenv/config";
import {readFile} from "node:fs/promises";
import pg from "pg";

const sqlPath = new URL("../SQL/hEvent.sql", import.meta.url);
const client = new pg.Client({connectionString: process.env.DATABASE_URL});

try {
    const sql = await readFile(sqlPath, "utf8");
    await client.connect();
    // On repart d'un schéma vide, sinon le CREATE TABLE plante si les tables existent déjà
    await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await client.query(sql);
    console.log("Base de données initialisée.");
} catch (err) {
    console.error("Échec de l'initialisation de la base de données :", err.message);
    process.exitCode = 1;
} finally {
    await client.end();
}
