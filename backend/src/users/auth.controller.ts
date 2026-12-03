import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import User from "./user.model.js";
import Incident from "../incidents/incident.model.js";
import jwt from "jsonwebtoken"; 

export const registerUser = async (req: Request, res: Response) => {
    try {
        const { name, email, password } = req.body;

        const hashedPassword = await bcrypt.hash(password, 12);

        const user = await User.create({
            name,
            email,
            password: hashedPassword
        });

        res.status(201).json({
            success: true,
            message: "User registered successfully",
            data: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error: any) {
        if (error.code === 11000) {
            res.status(409).json({
                success: false,
                message: "Email already registered"
            });
            return;
        }

        res.status(500).json({
            success: false,
            message: "Registration failed"
        });
    }
};
export const loginUser = async (req: Request, res: Response) => {
    try {
        const { email, password } = req.body;

        const user = await User.findOne({ email }).select("+password");

        if (!user) {
            res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
            return;
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
            return;
        }

        const secret = process.env.JWT_SECRET;

        if (!secret) {
            throw new Error("JWT_SECRET is not configured");
        }

        const token = jwt.sign(
            { id: user._id.toString(), role: user.role },
            secret,
            { expiresIn: "1d" }
        );

        res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Login failed"
        });
    }
};

export const promoteToDispatcher = async (req: Request, res: Response) => {
    try {
        const { userId } = req.body;

        const user = await User.findByIdAndUpdate(
            userId,
            { role: "DISPATCHER" },
            { new: true, runValidators: true }
        );

        if (!user) {
            res.status(404).json({
                success: false,
                message: "User not found"
            });
            return;
        }

        res.status(200).json({
            success: true,
            message: "User promoted to dispatcher",
            data: {
                id: user._id,
                name: user.name,
                role: user.role
            }
        });
  } catch (error) {
    console.error(error);

    res.status(500).json({
        success: false,
        message: "Failed to promote user"
    });
}
};
export const promoteToResponseTeam = async (req: Request, res: Response) => {
    try {
        const { userId } = req.body;

        const user = await User.findByIdAndUpdate(
            userId,
            { role: "RESPONSE_TEAM" },
            { new: true, runValidators: true }
        );

        if (!user) {
            res.status(404).json({
                success: false,
                message: "User not found"
            });
            return;
        }

        res.status(200).json({
            success: true,
            message: "User promoted to response team",
            data: user
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to promote user"
        });
    }
};

export const getResponseTeams = async (_req: Request, res: Response) => {
    try {
        const [teams, activeIncidents] = await Promise.all([
            User.find({ role: "RESPONSE_TEAM" }).select("name email"),
            Incident.find({
                status: { $in: ["ASSIGNED", "IN_PROGRESS"] },
                assignedTo: { $ne: null }
            }).select("assignedTo")
        ]);

        const busyCounts = new Map<string, number>();
        for (const inc of activeIncidents) {
            const id = inc.assignedTo?.toString();
            if (id) {
                busyCounts.set(id, (busyCounts.get(id) || 0) + 1);
            }
        }

        const data = teams.map((team) => {
            const activeCount = busyCounts.get(team._id.toString()) || 0;
            return {
                _id: team._id,
                name: team.name,
                email: team.email,
                activeAssignments: activeCount,
                available: activeCount === 0
            };
        });

        res.status(200).json({
            success: true,
            count: data.length,
            data
        });
    } catch (error) {
        console.error("Fetch response teams error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch response teams"
        });
    }
};