import { Request, Response, NextFunction } from "express";

interface AuthRequest extends Request {
    user?: {
        id: string;
        role: string;
    };
}

export const authorize = (...allowedRoles: string[]) => {
    return (req: AuthRequest, res: Response, next: NextFunction) => {

        if (!req.user || !allowedRoles.includes(req.user.role)) {
            res.status(403).json({
                success: false,
                message: "You do not have permission to perform this action"
            });
            return;
        }

        next();
    };
};