import { Response, NextFunction, Request } from "express";
import { sendError } from "../utils/response";

export const adminOnlyMiddleware = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    if (req.user && req.user.role === "ADMIN") {
        next();
    } else {
        sendError(res, "Forbidden: Requires Admin role", "FORBIDDEN", 403);
    }
};
