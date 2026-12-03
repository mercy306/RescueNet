import express from "express";
import dotenv from "dotenv";
import connectDB from "./config/database.js";
import healthRoutes from "./routes/health.routes.js";
import incidentRoutes from "./incidents/incident.routes.js";
import authRoutes from "./users/auth.routes.js";
import cors from "cors";

dotenv.config();

const app = express();

app.use(cors({
    origin: "http://localhost:5173"
}));

app.use(express.json({ limit: "5mb" }));

app.use("/api", healthRoutes);
app.use("/api/incidents", incidentRoutes);
app.use("/api/auth", authRoutes);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    await connectDB();

    app.listen(PORT, () => {
        console.log(`RescueNet server running on port ${PORT}`);
    });
};

startServer();