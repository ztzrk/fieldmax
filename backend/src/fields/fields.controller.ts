import { Request, Response } from "express";
import { FieldsService } from "./fields.service";
import {
    CreateField,
    UpdateField,
    RejectField,
    ToggleFieldClosure,
    DeleteMultipleFields,
    GetAvailability,
    UpsertFieldSchedules,
    CreateFieldBlock,
    FieldPricingRuleInput,
} from "../schemas/fields.schema";
import { Pagination } from "../schemas/pagination.schema";
import { asyncHandler } from "../utils/asyncHandler";
import { sendSuccess } from "../utils/response";

export class FieldsController {
    constructor(private service: FieldsService) {}

    public getAllPublic = asyncHandler(async (req: Request, res: Response) => {
        const query = req.query as unknown as Pagination;
        query.status = ["APPROVED"];
        const data = await this.service.findAll(query);
        sendSuccess(res, data.data, "Public fields retrieved", 200, data.meta);
    });

    public getAll = asyncHandler(async (req: Request, res: Response) => {
        const query = req.query as unknown as Pagination;
        if (req.user && req.user.role === "RENTER") {
            const data = await this.service.findAllForRenter(
                req.user.id,
                query
            );
            sendSuccess(res, data.data, "Fields retrieved", 200, data.meta);
        } else {
            if (!req.user || req.user.role === "USER") {
                query.status = ["APPROVED"];
            }
            const data = await this.service.findAll(query);
            sendSuccess(res, data.data, "Fields retrieved", 200, data.meta);
        }
    });

    public getById = asyncHandler(async (req: Request, res: Response) => {
        const { id } = req.params;
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 10;
        // Parse ratings if they exist
        let ratings: number[] | undefined;
        if (req.query.ratings) {
            if (Array.isArray(req.query.ratings)) {
                ratings = (req.query.ratings as string[]).map(Number);
            } else {
                ratings = [Number(req.query.ratings)];
            }
        }

        const data = await this.service.findById(id, {
            page,
            limit,
            ratings,
        });
        sendSuccess(res, data, "Field details retrieved");
    });

    public create = asyncHandler(async (req: Request, res: Response) => {
        const fieldData: CreateField = req.body;
        const data = await this.service.create(fieldData, req.user!);
        sendSuccess(res, data, "Field created successfully", 201);
    });

    public update = asyncHandler(async (req: Request, res: Response) => {
        const { id } = req.params;
        const fieldData: UpdateField = req.body;
        const data = await this.service.update(id, fieldData, req.user!);
        sendSuccess(res, data, "Field updated successfully");
    });

    public delete = asyncHandler(async (req: Request, res: Response) => {
        const { id } = req.params;
        const data = await this.service.delete(id, req.user!);
        sendSuccess(res, data, "Field deleted successfully");
    });

    public deleteMultiple = asyncHandler(
        async (req: Request, res: Response) => {
            const { ids }: DeleteMultipleFields = req.body;
            const data = await this.service.deleteMultiple(ids, req.user);
            sendSuccess(res, data, "Fields deleted successfully");
        }
    );

    public deletePhoto = asyncHandler(async (req: Request, res: Response) => {
        const { photoId } = req.params;
        const data = await this.service.deletePhoto(photoId);
        sendSuccess(res, data, "Photo deleted successfully");
    });

    public getAvailability = asyncHandler(
        async (req: Request, res: Response) => {
            const { fieldId } = req.params;
            const query = req.query as unknown as GetAvailability;
            const data = await this.service.getAvailability(fieldId, query);
            sendSuccess(res, data, "Availability retrieved");
        }
    );

    public approve = asyncHandler(async (req: Request, res: Response) => {
        const { id } = req.params;
        const data = await this.service.approve(id);
        sendSuccess(res, data, "Field approved successfully");
    });

    public reject = asyncHandler(async (req: Request, res: Response) => {
        const { id } = req.params;
        const data: RejectField = req.body;
        const rejectedField = await this.service.reject(id, data);
        sendSuccess(res, rejectedField, "Field rejected successfully");
    });

    public resubmit = asyncHandler(async (req: Request, res: Response) => {
        const { id } = req.params;
        const data = await this.service.resubmit(id);
        sendSuccess(res, data, "Field resubmitted for review");
    });

    public toggleClosure = asyncHandler(async (req: Request, res: Response) => {
        const { id } = req.params;
        const { isClosed }: ToggleFieldClosure = req.body;
        const data = await this.service.toggleClosure(id, isClosed, req.user!);
        sendSuccess(res, data, isClosed ? "Field closed" : "Field opened");
    });

    public upsertSchedules = asyncHandler(
        async (req: Request, res: Response) => {
            const { id } = req.params;
            const body: UpsertFieldSchedules = req.body;
            const data = await this.service.upsertFieldSchedules(
                id,
                body,
                req.user!
            );
            sendSuccess(
                res,
                data,
                "Jadwal operasional lapangan berhasil diperbarui."
            );
        }
    );

    public getBlocks = asyncHandler(async (req: Request, res: Response) => {
        const { id } = req.params;
        const data = await this.service.getFieldBlocks(id);
        sendSuccess(res, data, "Field blocks retrieved");
    });

    public createBlock = asyncHandler(async (req: Request, res: Response) => {
        const { id } = req.params;
        const body: CreateFieldBlock = req.body;
        const data = await this.service.createFieldBlock(id, body, req.user!);
        sendSuccess(res, data, "Blokir jadwal berhasil dibuat.", 201);
    });

    public deleteBlock = asyncHandler(async (req: Request, res: Response) => {
        const { id, blockId } = req.params;
        const data = await this.service.deleteFieldBlock(
            id,
            blockId,
            req.user!
        );
        sendSuccess(res, data, "Blokir jadwal berhasil dihapus.");
    });

    public createPricingRule = asyncHandler(
        async (req: Request, res: Response) => {
            const { id } = req.params;
            const body: FieldPricingRuleInput = req.body;
            const data = await this.service.createPricingRule(
                id,
                body,
                req.user!
            );
            sendSuccess(res, data, "Aturan tarif berhasil dibuat.", 201);
        }
    );

    public updatePricingRule = asyncHandler(
        async (req: Request, res: Response) => {
            const { id, ruleId } = req.params;
            const body: FieldPricingRuleInput = req.body;
            const data = await this.service.updatePricingRule(
                id,
                ruleId,
                body,
                req.user!
            );
            sendSuccess(res, data, "Aturan tarif berhasil diperbarui.");
        }
    );

    public deletePricingRule = asyncHandler(
        async (req: Request, res: Response) => {
            const { id, ruleId } = req.params;
            const data = await this.service.deletePricingRule(
                id,
                ruleId,
                req.user!
            );
            sendSuccess(res, data, "Aturan tarif berhasil dihapus.");
        }
    );
}
