import express from "express";
import dotenv from "dotenv";
import connectDB from "./config/database.js";
import healthRoutes from "./routes/health.routes.js";
import incidentRoutes from "./incidents/incident.routes.js";
import authRoutes from "./users/auth.routes.js";
import cors from "cors";

dotenv.config();

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error(`Origin ${origin} not allowed by CORS`));
        }
    }
}));

app.use(express.json({ limit: "5mb" }));

app.use(async (_req, _res, next) => {
    try {
        await connectDB();
        next();
    } catch (error) {
        next(error);
    }
});

app.use("/api", healthRoutes);
app.use("/api/incidents", incidentRoutes);
app.use("/api/auth", authRoutes);

const PORT = process.env.PORT || 5000;

if (!process.env.VERCEL) {
    const startServer = async () => {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`RescueNet server running on port ${PORT}`);
        });
    };

    startServer();
}

export default app;