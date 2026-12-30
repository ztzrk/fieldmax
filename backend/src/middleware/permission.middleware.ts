import { NextFunction, Request, Response } from "express";
import prisma from "../db";
import { sendError } from "../utils/response";

export const canManageVenue = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const user = req.user;
        const venueId = req.params.id || req.params.venueId;

        if (!user) {
            sendError(res, "Not authenticated", "UNAUTHORIZED", 401);
            return;
        }

        if (user.role === "ADMIN") {
            next();
            return;
        }

        if (user.role === "RENTER") {
            if (!venueId) {
                sendError(res, "Venue ID is required", "VALIDATION_ERROR", 400);
                return;
            }
            const venue = await prisma.venue.findUnique({
                where: { id: venueId },
                select: { renterId: true },
            });

            if (venue && venue.renterId === user.id) {
                next();
                return;
            }
        }

        sendError(
            res,
            "Forbidden: You do not have permission to manage this venue",
            "FORBIDDEN",
            403
        );
    } catch (e) {
        next(e);
    }
};

export const isVenueOwner = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const user = req.user;
        const venueId = req.params.id || req.params.venueId;

        if (!user || user.role !== "RENTER") {
            sendError(
                res,
                "Forbidden: Requires Renter role",
                "FORBIDDEN",
                403
            );
            return;
        }

        if (!venueId) {
            sendError(res, "Venue ID is required", "VALIDATION_ERROR", 400);
            return;
        }

        const venue = await prisma.venue.findUnique({
            where: { id: venueId },
            select: { renterId: true },
        });

        if (venue && user && venue.renterId === user.id) {
            next();
        } else {
            sendError(
                res,
                "Forbidden: You do not own this venue",
                "FORBIDDEN",
                403
            );
        }
    } catch (error) {
        next(error);
    }
};

export const canCreateFieldInVenue = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const user = req.user;
        const venueId = req.body.venueId;

        if (!user) {
            sendError(res, "Not authenticated", "UNAUTHORIZED", 401);
            return;
        }

        if (user.role === "ADMIN") {
            next();
            return;
        }

        if (user.role === "RENTER") {
            if (!venueId) {
                sendError(res, "Venue ID is required", "VALIDATION_ERROR", 400);
                return;
            }

            const venue = await prisma.venue.findUnique({
                where: { id: venueId },
                select: { renterId: true },
            });

            if (venue && venue.renterId === user.id) {
                next();
                return;
            }
        }

        sendError(
            res,
            "Forbidden: You do not own the target venue",
            "FORBIDDEN",
            403
        );
    } catch (error) {
        next(error);
    }
};

export const canManageField = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const user = req.user;
        const fieldId = req.params.id || req.params.fieldId;

        if (!user) {
            sendError(res, "Not authenticated", "UNAUTHORIZED", 401);
            return;
        }

        if (user.role === "ADMIN") {
            next();
            return;
        }

        if (user.role === "RENTER") {
            if (!fieldId) {
                sendError(res, "Field ID is required", "VALIDATION_ERROR", 400);
                return;
            }
            const field = await prisma.field.findUnique({
                where: { id: fieldId },
                select: { venue: { select: { renterId: true } } },
            });

            if (field && field.venue.renterId === user.id) {
                next();
                return;
            }
            sendError(
                res,
                "Forbidden: You do not own this field",
                "FORBIDDEN",
                403
            );
        } else {
            sendError(res, "Forbidden", "FORBIDDEN", 403);
        }
    } catch (error) {
        next(error);
    }
};

export const canManageVenuePhoto = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const user = req.user;
        const photoId = req.params.photoId;

        if (!user) {
            sendError(res, "Not authenticated", "UNAUTHORIZED", 401);
            return;
        }

        if (user.role === "ADMIN") {
            next();
            return;
        }

        if (user.role === "RENTER") {
            if (!photoId) {
                sendError(res, "Photo ID is required", "VALIDATION_ERROR", 400);
                return;
            }

            const photo = await prisma.venuePhoto.findUnique({
                where: { id: photoId },
                select: { venue: { select: { renterId: true } } },
            });

            if (photo && photo.venue.renterId === user.id) {
                next();
                return;
            }
        }

        sendError(
            res,
            "Forbidden: You do not own this photo",
            "FORBIDDEN",
            403
        );
    } catch (error) {
        next(error);
    }
};

export const canManageFieldPhoto = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const user = req.user;
        const photoId = req.params.photoId;

        if (!user) {
            sendError(res, "Not authenticated", "UNAUTHORIZED", 401);
            return;
        }

        if (user.role === "ADMIN") {
            next();
            return;
        }

        if (user.role === "RENTER") {
            if (!photoId) {
                sendError(res, "Photo ID is required", "VALIDATION_ERROR", 400);
                return;
            }

            const photo = await prisma.fieldPhoto.findUnique({
                where: { id: photoId },
                select: {
                    field: { select: { venue: { select: { renterId: true } } } },
                },
            });

            if (photo && photo.field.venue.renterId === user.id) {
                next();
                return;
            }
        }

        sendError(
            res,
            "Forbidden: You do not own this photo",
            "FORBIDDEN",
            403
        );
    } catch (error) {
        next(error);
    }
};

export const renterOnlyMiddleware = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const user = req.user;
    if (user && user.role === "RENTER") {
        next();
    } else {
        sendError(res, "Forbidden: Requires Renter role", "FORBIDDEN", 403);
    }
};
