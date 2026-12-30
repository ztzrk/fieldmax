import { Request, Response } from "express";
import { PaymentsService } from "./payments.service";
import { config } from "../config/env";
import { asyncHandler } from "../utils/asyncHandler";
import { sendSuccess } from "../utils/response";

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class PaymentsController {
    constructor(private service: PaymentsService) {}

    public handleNotification = asyncHandler(
        async (req: Request, res: Response) => {
            const notificationJson = req.body;
            await this.service.handleMidtransNotification(notificationJson);
            sendSuccess(res, null, "Notification received successfully.");
        }
    );

    public handleRedirect = asyncHandler(
        async (req: Request, res: Response) => {
            const rawOrderId = req.query.order_id;
            const orderId =
                typeof rawOrderId === "string" && UUID_REGEX.test(rawOrderId)
                    ? rawOrderId
                    : null;
            const baseFrontendUrl = config.FRONTEND_URL.replace(/\/$/, "");
            const redirectUrl = orderId
                ? `${baseFrontendUrl}/bookings/${orderId}`
                : `${baseFrontendUrl}/bookings`;
            res.redirect(redirectUrl);
        }
    );
}
