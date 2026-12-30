import rateLimit from "express-rate-limit";
import type { RequestHandler } from "express";
import { logger } from "../utils/logger";
import { config } from "../config/env";
import { sendError } from "../utils/response";

// Middleware to bypass rate limiting in development
const limiterOrNext = (limiter: RequestHandler): RequestHandler => {
    return config.NODE_ENV === "production"
        ? limiter
        : (_req, _res, next) => next();
};

export const globalLimiter = limiterOrNext(
    rateLimit({
        windowMs: config.RATE_LIMIT_WINDOW_MS,
        max: config.RATE_LIMIT_MAX_REQUESTS,
        standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
        legacyHeaders: false, // Disable the `X-RateLimit-*` headers
        handler: (req, res, _next, options) => {
            logger.warn(
                `Rate limit exceeded for IP: ${req.ip} on route: ${req.originalUrl}`
            );
            sendError(
                res,
                "Too many requests from this IP, please try again after 15 minutes",
                "RATE_LIMIT_EXCEEDED",
                options.statusCode
            );
        },
    })
);

export const authLimiter = limiterOrNext(
    rateLimit({
        windowMs: config.RATE_LIMIT_WINDOW_MS,
        max: config.AUTH_RATE_LIMIT_MAX_REQUESTS,
        standardHeaders: true,
        legacyHeaders: false,
        handler: (req, res, _next, options) => {
            logger.warn(
                `Auth rate limit exceeded for IP: ${req.ip} on route: ${req.originalUrl}`
            );
            sendError(
                res,
                "Too many login attempts from this IP, please try again after 15 minutes",
                "RATE_LIMIT_EXCEEDED",
                options.statusCode
            );
        },
    })
);
