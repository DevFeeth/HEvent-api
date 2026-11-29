import 'dotenv/config';
import { PrismaClient } from '../../generated/prisma/client.ts';
import { PrismaPg } from '@prisma/adapter-pg';

// Une seule instance de Prisma pour toute l'API ; Prisma 7 passe par l'adapter pg
const prisma = new PrismaClient({
    adapter: new PrismaPg({
        connectionString: process.env.DATABASE_URL
    })
});

export default prisma;