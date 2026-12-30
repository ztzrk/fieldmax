import { NextFunction, Request, Response } from "express";
import prisma from "../db";
import { sendError } from "../utils/response";

export const authMiddleware = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const sessionId = req.cookies["sessionId"];
        if (!sessionId) {
            sendError(res, "Not authenticated", "UNAUTHORIZED", 401);
            return;
        }

        const session = await prisma.session.findUnique({
            where: { id: sessionId },
            include: {
                user: {
                    include: {
                        profile: true,
                    },
                },
            },
        });

        if (!session || session.expiresAt < new Date()) {
            if (session) {
                await prisma.session.deleteMany({ where: { id: sessionId } });
            }
            sendError(res, "Session expired or invalid", "UNAUTHORIZED", 401);
            return;
        }

        req.user = session.user;
        next();
    } catch {
        sendError(res, "Authentication failed", "UNAUTHORIZED", 401);
    }
};
