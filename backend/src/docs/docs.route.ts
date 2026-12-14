// src/docs/docs.route.ts
import { Router, Request, Response } from "express";
import { buildOpenApiSpec } from "./openapi";

export class DocsRoute {
    public router = Router();

    constructor() {
        this.initializeRoutes();
    }

    private initializeRoutes() {
        // OpenAPI 3.1 JSON specification
        this.router.get("/openapi.json", (req: Request, res: Response) => {
            const proto = req.headers["x-forwarded-proto"] || req.protocol || "https";
            const host = req.headers["x-forwarded-host"] || req.get("host");
            const origin = host ? `${proto}://${host}` : undefined;

            res.setHeader("Cache-Control", "public, max-age=300");
            res.json(buildOpenApiSpec(origin));
        });

        // Interactive Scalar API Reference UI
        this.router.get("/docs", (_req: Request, res: Response) => {
            // Allow Scalar CDN scripts, styles, fonts, and same-origin API requests
            res.setHeader(
                "Content-Security-Policy",
                [
                    "default-src 'self'",
                    "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
                    "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com",
                    "font-src 'self' data: https://cdn.jsdelivr.net https://fonts.gstatic.com",
                    "img-src 'self' data: https:",
                    "connect-src 'self' https: http://localhost:*",
                ].join("; ")
            );
            res.setHeader("Content-Type", "text/html; charset=utf-8");

            const config = JSON.stringify({
                url: "/openapi.json",
                theme: "default",
                layout: "modern",
                defaultHttpClient: {
                    targetKey: "js",
                    clientKey: "fetch",
                },
                withDefaultFonts: true,
                hideModels: false,
            });

            res.send(`<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>FieldMax API Reference — Scalar</title>
    <style>
        body { margin: 0; padding: 0; }
    </style>
</head>
<body>
    <script id="api-reference" data-url="/openapi.json" data-configuration='${config}'></script>
    <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
</body>
</html>`);
        });
    }
}
