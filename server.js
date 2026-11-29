import express from "express";
import cors from "cors";
import pinoHTTP from "pino-http";
import {logger} from "./src/utils/logger.js"
import {default as Router} from "./src/routes/index.js";
import {startExpireOrdersJob} from "./src/jobs/expireOrders.js";

const app = express();
const port = 3001;

app.use(pinoHTTP({logger}));

// X-Total-Count doit être exposé, sinon le navigateur cache ce header au back-office (pagination)
app.use(cors({exposedHeaders: ["X-Total-Count"]}));
app.use(express.json());
app.use("/api/v1", Router);

// Toute URL qui n'a pas été gérée au-dessus finit ici
app.use((req, res) => {
    req.log.warn(`Bad URL: ${req.path}`);
    return res.status(404).send("This URL is not supported by the application");
});

app.listen(port, "0.0.0.0", () => {
    logger.info(`HEvent api listening at http://localhost:${port}`);
});

startExpireOrdersJob();