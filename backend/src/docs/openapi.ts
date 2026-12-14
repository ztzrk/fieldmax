// src/docs/openapi.ts
// OpenAPI 3.1.0 specification for FieldMax REST API

type OpenApiObject = Record<string, unknown>;

const uuidParam = (name: string, description: string): OpenApiObject => ({
    name,
    in: "path",
    required: true,
    description,
    schema: { type: "string", format: "uuid" },
});

const paginationParams: OpenApiObject[] = [
    { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
    { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 10 } },
    { name: "search", in: "query", schema: { type: "string" } },
    { name: "sortBy", in: "query", schema: { type: "string" } },
    { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"] } },
];

const jsonBody = (schema: OpenApiObject, example?: OpenApiObject): OpenApiObject => ({
    required: true,
    content: {
        "application/json": {
            schema,
            ...(example ? { example } : {}),
        },
    },
});

const multipartBody = (fieldName: string, multiple = false): OpenApiObject => ({
    required: true,
    content: {
        "multipart/form-data": {
            schema: {
                type: "object",
                required: [fieldName],
                properties: {
                    [fieldName]: multiple
                        ? {
                              type: "array",
                              maxItems: 5,
                              items: { type: "string", format: "binary" },
                              description: "Maksimal 5 berkas gambar (JPEG, PNG, WebP, maks. 5 MB/berkas)",
                          }
                        : {
                              type: "string",
                              format: "binary",
                              description: "Berkas gambar (JPEG, PNG, WebP, maks. 5 MB)",
                          },
                },
            },
        },
    },
});

const okResponse = (description = "Permintaan berhasil"): OpenApiObject => ({
    "200": {
        description,
        content: {
            "application/json": {
                schema: { $ref: "#/components/schemas/ApiResponse" },
            },
        },
    },
    "400": { $ref: "#/components/responses/BadRequest" },
    "401": { $ref: "#/components/responses/Unauthorized" },
});

const createdResponse = (description = "Data berhasil dibuat"): OpenApiObject => ({
    "201": {
        description,
        content: {
            "application/json": {
                schema: { $ref: "#/components/schemas/ApiResponse" },
            },
        },
    },
    "400": { $ref: "#/components/responses/BadRequest" },
    "401": { $ref: "#/components/responses/Unauthorized" },
});

const authRequired = [{ cookieAuth: [] }];

export function buildOpenApiSpec(origin?: string): OpenApiObject {
    const servers: OpenApiObject[] = [];
    if (origin) {
        servers.push({
            url: origin,
            description: "Server Aktif (Same-Origin — direkomendasikan untuk uji cookie sesi)",
        });
    }
    if (!origin || origin !== "https://fieldmax-backend.vercel.app") {
        servers.push({
            url: "https://fieldmax-backend.vercel.app",
            description: "Production (Vercel Serverless)",
        });
    }
    if (!origin || !origin.includes("localhost")) {
        servers.push({
            url: "http://localhost:3000",
            description: "Local Development",
        });
    }

    return {
        openapi: "3.1.0",
        info: {
            title: "FieldMax REST API",
            version: "1.0.0",
            description: [
                "Dokumentasi dan *playground* interaktif REST API **FieldMax** — platform *marketplace* reservasi lapangan olahraga *multi-tenant*.",
                "",
                "### Cara Uji Coba Endpoint Terproteksi (Session Cookie)",
                "1. Autentikasi FieldMax menggunakan **HttpOnly Session Cookie (`sessionId`)** yang tersimpan di basis data PostgreSQL (bukan JWT Bearer).",
                "2. Untuk menguji endpoint yang memerlukan login, jalankan **`POST /api/auth/login`** terlebih dahulu langsung dari halaman ini menggunakan server *Same-Origin*.",
                "3. Setelah login berhasil, peramban akan otomatis mengirim cookie `sessionId` pada setiap permintaan berikutnya (`USER`, `RENTER`, maupun `ADMIN`).",
            ].join("\n"),
            contact: {
                name: "FieldMax Team",
                email: "fieldmax.ofc@gmail.com",
            },
        },
        servers,
        tags: [
            { name: "System", description: "Pemeriksaan kesehatan layanan dan konektivitas basis data" },
            { name: "Auth", description: "Registrasi, login berbasis sesi, verifikasi email, dan pemulihan kata sandi" },
            { name: "Home", description: "Agregasi data beranda publik" },
            { name: "Profile", description: "Pengelolaan profil pengguna dan perubahan kata sandi" },
            { name: "Sport Types", description: "Data master cabang olahraga" },
            { name: "Venues", description: "Katalog, pengelolaan, dan moderasi tempat olahraga (venue)" },
            { name: "Fields", description: "Katalog lapangan, ketersediaan slot, jadwal, blokir pemeliharaan, dan tarif dinamis" },
            { name: "Bookings & Refunds", description: "Pemesanan lapangan, validasi pencegahan double booking, ubah jadwal, dan pengembalian dana" },
            { name: "Renter Portal", description: "Endpoint khusus mitra pengelola tempat olahraga (dashboard, QR check-in, reschedule, pendapatan)" },
            { name: "Payments", description: "Webhook notifikasi dan redirect pembayaran Midtrans Snap" },
            { name: "Reviews", description: "Ulasan dan penilaian lapangan oleh pelanggan" },
            { name: "Reports", description: "Tiket pengaduan kendala dan balasan dua arah" },
            { name: "Dashboard", description: "Statistik analitik untuk Admin dan Renter" },
            { name: "Users (Admin)", description: "Manajemen akun pengguna khusus Administrator" },
            { name: "Uploads", description: "Unggah foto venue, lapangan, profil, logo mitra, dan lampiran laporan via ImageKit CDN" },
        ],
        components: {
            securitySchemes: {
                cookieAuth: {
                    type: "apiKey",
                    in: "cookie",
                    name: "sessionId",
                    description: "Cookie sesi HttpOnly yang otomatis disetel setelah POST /api/auth/login",
                },
            },
            responses: {
                BadRequest: {
                    description: "Validasi permintaan gagal atau parameter tidak valid",
                    content: {
                        "application/json": {
                            schema: { $ref: "#/components/schemas/ErrorResponse" },
                        },
                    },
                },
                Unauthorized: {
                    description: "Sesi tidak ditemukan atau sudah kedaluwarsa",
                    content: {
                        "application/json": {
                            schema: { $ref: "#/components/schemas/ErrorResponse" },
                        },
                    },
                },
                Forbidden: {
                    description: "Peran atau hak akses pengguna tidak mencukupi",
                    content: {
                        "application/json": {
                            schema: { $ref: "#/components/schemas/ErrorResponse" },
                        },
                    },
                },
            },
            schemas: {
                ApiResponse: {
                    type: "object",
                    properties: {
                        success: { type: "boolean", example: true },
                        message: { type: "string", example: "Berhasil" },
                        data: {},
                    },
                },
                ErrorResponse: {
                    type: "object",
                    properties: {
                        success: { type: "boolean", example: false },
                        message: { type: "string", example: "Terjadi kesalahan validasi" },
                        errors: { type: "array", items: { type: "object" } },
                    },
                },
                VenueScheduleItem: {
                    type: "object",
                    required: ["dayOfWeek", "openTime", "closeTime"],
                    properties: {
                        dayOfWeek: { type: "integer", minimum: 0, maximum: 6, description: "0=Minggu .. 6=Sabtu" },
                        openTime: { type: "string", example: "07:00" },
                        closeTime: { type: "string", example: "23:00" },
                    },
                },
            },
        },
        paths: {
            // ================= SYSTEM =================
            "/api/health": {
                get: {
                    tags: ["System"],
                    summary: "Cek kesehatan API & basis data PostgreSQL",
                    description: "Menjalankan `SELECT 1` pada PostgreSQL untuk memverifikasi konektivitas basis data.",
                    responses: {
                        "200": {
                            description: "Layanan dan basis data terhubung",
                            content: {
                                "application/json": {
                                    example: { status: "ok", db: "connected" },
                                },
                            },
                        },
                        "503": { description: "Basis data tidak dapat dijangkau" },
                    },
                },
            },

            // ================= AUTH =================
            "/api/auth/register": {
                post: {
                    tags: ["Auth"],
                    summary: "Registrasi akun pengguna atau mitra baru",
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["fullName", "email", "password", "confirmPassword", "role"],
                            properties: {
                                fullName: { type: "string", minLength: 2 },
                                email: { type: "string", format: "email" },
                                password: { type: "string", minLength: 8 },
                                confirmPassword: { type: "string", minLength: 8 },
                                role: { type: "string", enum: ["USER", "RENTER", "ADMIN"] },
                            },
                        },
                        {
                            fullName: "Andi Pratama",
                            email: "andi@example.com",
                            password: "Password123!",
                            confirmPassword: "Password123!",
                            role: "USER",
                        }
                    ),
                    responses: createdResponse("Akun berhasil dibuat dan kode verifikasi dikirim ke email"),
                },
            },
            "/api/auth/login": {
                post: {
                    tags: ["Auth"],
                    summary: "Login akun (menyetel cookie sesi sessionId)",
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["email", "password"],
                            properties: {
                                email: { type: "string", format: "email" },
                                password: { type: "string" },
                            },
                        },
                        { email: "user@example.com", password: "password123" }
                    ),
                    responses: okResponse("Login berhasil dan cookie sessionId disetel"),
                },
            },
            "/api/auth/logout": {
                post: {
                    tags: ["Auth"],
                    summary: "Logout dan hapus sesi aktif",
                    responses: okResponse("Sesi berhasil diakhiri"),
                },
            },
            "/api/auth/me": {
                get: {
                    tags: ["Auth"],
                    summary: "Ambil data akun yang sedang login",
                    security: authRequired,
                    responses: okResponse("Profil sesi aktif"),
                },
            },
            "/api/auth/verify": {
                post: {
                    tags: ["Auth"],
                    summary: "Verifikasi email dengan kode OTP 6 digit",
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["email", "code"],
                            properties: {
                                email: { type: "string", format: "email" },
                                code: { type: "string" },
                            },
                        },
                        { email: "andi@example.com", code: "123456" }
                    ),
                    responses: okResponse("Email berhasil diverifikasi"),
                },
            },
            "/api/auth/resend-code": {
                post: {
                    tags: ["Auth"],
                    summary: "Kirim ulang kode verifikasi email",
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["email"],
                            properties: { email: { type: "string", format: "email" } },
                        },
                        { email: "andi@example.com" }
                    ),
                    responses: okResponse("Kode verifikasi dikirim ulang"),
                },
            },
            "/api/auth/forgot-password": {
                post: {
                    tags: ["Auth"],
                    summary: "Kirim tautan/token pemulihan kata sandi",
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["email"],
                            properties: { email: { type: "string", format: "email" } },
                        },
                        { email: "andi@example.com" }
                    ),
                    responses: okResponse("Email pemulihan kata sandi dikirim"),
                },
            },
            "/api/auth/reset-password": {
                post: {
                    tags: ["Auth"],
                    summary: "Atur ulang kata sandi menggunakan token",
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["token", "password", "confirmPassword"],
                            properties: {
                                token: { type: "string" },
                                password: { type: "string", minLength: 8 },
                                confirmPassword: { type: "string", minLength: 8 },
                            },
                        },
                        {
                            token: "reset-token-uuid",
                            password: "NewPassword123!",
                            confirmPassword: "NewPassword123!",
                        }
                    ),
                    responses: okResponse("Kata sandi berhasil diperbarui"),
                },
            },

            // ================= HOME =================
            "/api/home": {
                get: {
                    tags: ["Home"],
                    summary: "Ambil data agregasi halaman beranda publik",
                    responses: okResponse("Statistik, lapangan populer, venue terpopuler, dan cabang olahraga"),
                },
            },

            // ================= PROFILE =================
            "/api/profile/me": {
                get: {
                    tags: ["Profile"],
                    summary: "Lihat profil pengguna yang sedang login",
                    security: authRequired,
                    responses: okResponse(),
                },
                patch: {
                    tags: ["Profile"],
                    summary: "Perbarui informasi profil pengguna atau bisnis mitra",
                    security: authRequired,
                    requestBody: jsonBody(
                        {
                            type: "object",
                            properties: {
                                fullName: { type: "string" },
                                phoneNumber: { type: "string" },
                                bio: { type: "string" },
                                address: { type: "string" },
                                profilePictureUrl: { type: "string", format: "uri", nullable: true },
                                companyName: { type: "string", nullable: true },
                                companyDescription: { type: "string", nullable: true },
                                companyLogoUrl: { type: "string", format: "uri", nullable: true },
                                companyWebsite: { type: "string", format: "uri", nullable: true },
                            },
                        },
                        {
                            fullName: "Andi Pratama",
                            phoneNumber: "+628123456789",
                            address: "Jl. A.P. Pettarani, Makassar",
                        }
                    ),
                    responses: okResponse("Profil berhasil diperbarui"),
                },
                delete: {
                    tags: ["Profile"],
                    summary: "Hapus akun pengguna saat ini",
                    security: authRequired,
                    responses: okResponse("Akun berhasil dihapus"),
                },
            },
            "/api/profile/change-password": {
                patch: {
                    tags: ["Profile"],
                    summary: "Ubah kata sandi akun aktif",
                    security: authRequired,
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["oldPassword", "newPassword"],
                            properties: {
                                oldPassword: { type: "string" },
                                newPassword: { type: "string", minLength: 8 },
                            },
                        },
                        { oldPassword: "PasswordLama123", newPassword: "PasswordBaru123!" }
                    ),
                    responses: okResponse("Kata sandi berhasil diubah"),
                },
            },

            // ================= SPORT TYPES =================
            "/api/sport-types": {
                get: {
                    tags: ["Sport Types"],
                    summary: "Daftar seluruh cabang olahraga",
                    parameters: paginationParams,
                    responses: okResponse(),
                },
                post: {
                    tags: ["Sport Types"],
                    summary: "Tambah cabang olahraga baru (Admin)",
                    security: authRequired,
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["name"],
                            properties: { name: { type: "string" } },
                        },
                        { name: "Padel" }
                    ),
                    responses: createdResponse(),
                },
            },
            "/api/sport-types/{id}": {
                put: {
                    tags: ["Sport Types"],
                    summary: "Ubah nama cabang olahraga (Admin)",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID cabang olahraga")],
                    requestBody: jsonBody({ type: "object", properties: { name: { type: "string" } } }, { name: "Futsal Indoor" }),
                    responses: okResponse(),
                },
                delete: {
                    tags: ["Sport Types"],
                    summary: "Hapus cabang olahraga (Admin)",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID cabang olahraga")],
                    responses: okResponse(),
                },
            },
            "/api/sport-types/multiple": {
                post: {
                    tags: ["Sport Types"],
                    summary: "Hapus beberapa cabang olahraga sekaligus (Admin)",
                    security: authRequired,
                    requestBody: jsonBody({
                        type: "object",
                        required: ["ids"],
                        properties: { ids: { type: "array", items: { type: "string", format: "uuid" } } },
                    }),
                    responses: okResponse(),
                },
            },

            // ================= VENUES =================
            "/api/venues/public": {
                get: {
                    tags: ["Venues"],
                    summary: "Daftar tempat olahraga publik terverifikasi",
                    parameters: [
                        ...paginationParams,
                        { name: "sportTypeId", in: "query", schema: { type: "string" }, description: "Filter ID cabang olahraga (CSV)" },
                    ],
                    responses: okResponse(),
                },
            },
            "/api/venues/public/{id}": {
                get: {
                    tags: ["Venues"],
                    summary: "Detail tempat olahraga publik",
                    parameters: [uuidParam("id", "ID venue")],
                    responses: okResponse(),
                },
            },
            "/api/venues": {
                get: {
                    tags: ["Venues"],
                    summary: "Daftar tempat olahraga (terproteksi / Admin & Renter)",
                    security: authRequired,
                    parameters: [
                        ...paginationParams,
                        { name: "status", in: "query", schema: { type: "string" }, description: "DRAFT,PENDING,APPROVED,REJECTED (CSV)" },
                    ],
                    responses: okResponse(),
                },
                post: {
                    tags: ["Venues"],
                    summary: "Buat tempat olahraga baru",
                    security: authRequired,
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["name", "address", "renterId"],
                            properties: {
                                name: { type: "string" },
                                address: { type: "string" },
                                city: { type: "string", nullable: true },
                                district: { type: "string", nullable: true },
                                province: { type: "string", nullable: true },
                                postalCode: { type: "string", nullable: true },
                                description: { type: "string", nullable: true },
                                renterId: { type: "string", format: "uuid" },
                                isRefundable: { type: "boolean" },
                                refundDeadlineHours: { type: "integer", minimum: 1, maximum: 720 },
                                schedules: { type: "array", items: { $ref: "#/components/schemas/VenueScheduleItem" } },
                            },
                        },
                        {
                            name: "Arena Sport Makassar",
                            address: "Jl. A.P. Pettarani No. 45",
                            city: "Makassar",
                            district: "Rappocini",
                            province: "Sulawesi Selatan",
                            renterId: "00000000-0000-0000-0000-000000000000",
                            isRefundable: true,
                            refundDeadlineHours: 24,
                        }
                    ),
                    responses: createdResponse(),
                },
            },
            "/api/venues/list": {
                get: {
                    tags: ["Venues"],
                    summary: "Daftar ringkas venue (untuk dropdown/selector)",
                    security: authRequired,
                    responses: okResponse(),
                },
            },
            "/api/venues/{id}": {
                get: {
                    tags: ["Venues"],
                    summary: "Detail venue (terproteksi)",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID venue")],
                    responses: okResponse(),
                },
                put: {
                    tags: ["Venues"],
                    summary: "Perbarui informasi & jadwal operasional venue",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID venue")],
                    requestBody: jsonBody({
                        type: "object",
                        properties: {
                            name: { type: "string" },
                            address: { type: "string" },
                            city: { type: "string", nullable: true },
                            description: { type: "string", nullable: true },
                            isRefundable: { type: "boolean" },
                            refundDeadlineHours: { type: "integer", minimum: 1, maximum: 720 },
                            schedules: { type: "array", items: { $ref: "#/components/schemas/VenueScheduleItem" } },
                        },
                    }),
                    responses: okResponse(),
                },
                delete: {
                    tags: ["Venues"],
                    summary: "Hapus venue",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID venue")],
                    responses: okResponse(),
                },
            },
            "/api/venues/multiple": {
                post: {
                    tags: ["Venues"],
                    summary: "Hapus beberapa venue sekaligus",
                    security: authRequired,
                    requestBody: jsonBody({
                        type: "object",
                        required: ["ids"],
                        properties: { ids: { type: "array", items: { type: "string", format: "uuid" } } },
                    }),
                    responses: okResponse(),
                },
            },
            "/api/venues/{id}/approve": {
                patch: {
                    tags: ["Venues"],
                    summary: "Setujui publikasi venue (Admin)",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID venue")],
                    responses: okResponse(),
                },
            },
            "/api/venues/{id}/reject": {
                patch: {
                    tags: ["Venues"],
                    summary: "Tolak pengajuan venue beserta alasan (Admin)",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID venue")],
                    requestBody: jsonBody(
                        { type: "object", required: ["rejectionReason"], properties: { rejectionReason: { type: "string" } } },
                        { rejectionReason: "Foto fasilitas lapangan belum jelas." }
                    ),
                    responses: okResponse(),
                },
            },
            "/api/venues/{id}/submit": {
                patch: {
                    tags: ["Venues"],
                    summary: "Ajukan venue dari DRAFT ke PENDING (Pemilik Venue)",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID venue")],
                    responses: okResponse(),
                },
            },
            "/api/venues/{id}/resubmit": {
                patch: {
                    tags: ["Venues"],
                    summary: "Ajukan ulang venue yang ditolak (Pemilik Venue)",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID venue")],
                    responses: okResponse(),
                },
            },
            "/api/venues/photos/{photoId}": {
                delete: {
                    tags: ["Venues"],
                    summary: "Hapus foto galeri venue",
                    security: authRequired,
                    parameters: [uuidParam("photoId", "ID foto venue")],
                    responses: okResponse(),
                },
            },

            // ================= FIELDS =================
            "/api/fields/public": {
                get: {
                    tags: ["Fields"],
                    summary: "Katalog lapangan publik terverifikasi",
                    parameters: [
                        ...paginationParams,
                        { name: "sportTypeId", in: "query", schema: { type: "string" } },
                        { name: "minPrice", in: "query", schema: { type: "number" } },
                        { name: "maxPrice", in: "query", schema: { type: "number" } },
                    ],
                    responses: okResponse(),
                },
            },
            "/api/fields": {
                get: {
                    tags: ["Fields"],
                    summary: "Daftar lapangan (opsional auth; Admin/Renter melihat seluruh status)",
                    parameters: [
                        ...paginationParams,
                        { name: "status", in: "query", schema: { type: "string" } },
                        { name: "isClosed", in: "query", schema: { type: "string" } },
                        { name: "sportTypeId", in: "query", schema: { type: "string" } },
                        { name: "minPrice", in: "query", schema: { type: "number" } },
                        { name: "maxPrice", in: "query", schema: { type: "number" } },
                    ],
                    responses: okResponse(),
                },
                post: {
                    tags: ["Fields"],
                    summary: "Tambah unit lapangan baru di dalam venue",
                    security: authRequired,
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["name", "venueId", "sportTypeId", "pricePerHour"],
                            properties: {
                                name: { type: "string" },
                                venueId: { type: "string", format: "uuid" },
                                sportTypeId: { type: "string", format: "uuid" },
                                pricePerHour: { type: "number", minimum: 0 },
                                description: { type: "string", nullable: true },
                                isClosed: { type: "boolean" },
                                isRefundable: { type: "boolean", nullable: true },
                                refundDeadlineHours: { type: "integer", minimum: 1, maximum: 720, nullable: true },
                            },
                        },
                        {
                            name: "Lapangan Futsal A (Sintetis)",
                            venueId: "00000000-0000-0000-0000-000000000000",
                            sportTypeId: "00000000-0000-0000-0000-000000000000",
                            pricePerHour: 150000,
                            description: "Rumput sintetis standar FIFA dengan pencahayaan LED.",
                        }
                    ),
                    responses: createdResponse(),
                },
            },
            "/api/fields/{id}": {
                get: {
                    tags: ["Fields"],
                    summary: "Detail lengkap lapangan (jadwal, tarif dinamis, ulasan, foto)",
                    parameters: [uuidParam("id", "ID lapangan")],
                    responses: okResponse(),
                },
                put: {
                    tags: ["Fields"],
                    summary: "Perbarui data unit lapangan",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID lapangan")],
                    requestBody: jsonBody({
                        type: "object",
                        properties: {
                            name: { type: "string" },
                            sportTypeId: { type: "string", format: "uuid" },
                            pricePerHour: { type: "number", minimum: 0 },
                            description: { type: "string", nullable: true },
                            isClosed: { type: "boolean" },
                            isRefundable: { type: "boolean", nullable: true },
                            refundDeadlineHours: { type: "integer", nullable: true },
                        },
                    }),
                    responses: okResponse(),
                },
                delete: {
                    tags: ["Fields"],
                    summary: "Hapus unit lapangan",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID lapangan")],
                    responses: okResponse(),
                },
            },
            "/api/fields/multiple": {
                post: {
                    tags: ["Fields"],
                    summary: "Hapus beberapa lapangan sekaligus",
                    security: authRequired,
                    requestBody: jsonBody({
                        type: "object",
                        required: ["ids"],
                        properties: { ids: { type: "array", items: { type: "string", format: "uuid" } } },
                    }),
                    responses: okResponse(),
                },
            },
            "/api/fields/{fieldId}/availability": {
                get: {
                    tags: ["Fields"],
                    summary: "Cek ketersediaan slot jam & tarif per sesi (real-time)",
                    parameters: [
                        uuidParam("fieldId", "ID lapangan"),
                        { name: "date", in: "query", required: true, schema: { type: "string", format: "date", example: "2026-12-20" } },
                        { name: "excludeBookingId", in: "query", schema: { type: "string", format: "uuid" }, description: "Abaikan booking tertentu saat reschedule" },
                        { name: "includeMeta", in: "query", schema: { type: "string", enum: ["true", "false"] } },
                    ],
                    responses: okResponse("Daftar slot jam kosong beserta harga per sesi dan blokir aktif"),
                },
            },
            "/api/fields/{id}/approve": {
                patch: {
                    tags: ["Fields"],
                    summary: "Setujui publikasi lapangan (Admin)",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID lapangan")],
                    responses: okResponse(),
                },
            },
            "/api/fields/{id}/reject": {
                patch: {
                    tags: ["Fields"],
                    summary: "Tolak pengajuan lapangan (Admin)",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID lapangan")],
                    requestBody: jsonBody({ type: "object", required: ["rejectionReason"], properties: { rejectionReason: { type: "string" } } }),
                    responses: okResponse(),
                },
            },
            "/api/fields/{id}/resubmit": {
                patch: {
                    tags: ["Fields"],
                    summary: "Ajukan ulang lapangan yang ditolak",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID lapangan")],
                    responses: okResponse(),
                },
            },
            "/api/fields/{id}/closure": {
                patch: {
                    tags: ["Fields"],
                    summary: "Buka atau tutup sementara operasional lapangan",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID lapangan")],
                    requestBody: jsonBody({ type: "object", required: ["isClosed"], properties: { isClosed: { type: "boolean" } } }, { isClosed: false }),
                    responses: okResponse(),
                },
            },
            "/api/fields/{id}/schedules": {
                put: {
                    tags: ["Fields"],
                    summary: "Atur jadwal operasional khusus tingkat lapangan (override venue)",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID lapangan")],
                    requestBody: jsonBody({
                        type: "object",
                        required: ["schedules"],
                        properties: { schedules: { type: "array", items: { $ref: "#/components/schemas/VenueScheduleItem" } } },
                    }),
                    responses: okResponse(),
                },
            },
            "/api/fields/{id}/blocks": {
                get: {
                    tags: ["Fields"],
                    summary: "Daftar jadwal pemeliharaan / blokir lapangan",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID lapangan")],
                    responses: okResponse(),
                },
                post: {
                    tags: ["Fields"],
                    summary: "Tambah blokir jadwal / pemeliharaan lapangan",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID lapangan")],
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["startDate"],
                            properties: {
                                startDate: { type: "string", format: "date" },
                                endDate: { type: "string", format: "date" },
                                isFullDay: { type: "boolean", default: true },
                                startTime: { type: "string", example: "08:00" },
                                endTime: { type: "string", example: "12:00" },
                                reason: { type: "string", enum: ["MAINTENANCE", "HOLIDAY", "TOURNAMENT", "WALK_IN", "OTHER"] },
                                note: { type: "string" },
                            },
                        },
                        { startDate: "2026-12-25", isFullDay: false, startTime: "08:00", endTime: "12:00", reason: "MAINTENANCE", note: "Perawatan rumput" }
                    ),
                    responses: createdResponse(),
                },
            },
            "/api/fields/{id}/blocks/{blockId}": {
                delete: {
                    tags: ["Fields"],
                    summary: "Hapus blokir jadwal lapangan",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID lapangan"), uuidParam("blockId", "ID blokir")],
                    responses: okResponse(),
                },
            },
            "/api/fields/{id}/pricing-rules": {
                post: {
                    tags: ["Fields"],
                    summary: "Tambah aturan tarif dinamis (mis. Prime Time Malam / Akhir Pekan)",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID lapangan")],
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["name", "daysOfWeek", "startTime", "endTime", "pricePerHour"],
                            properties: {
                                name: { type: "string" },
                                daysOfWeek: { type: "array", items: { type: "integer", minimum: 0, maximum: 6 } },
                                startTime: { type: "string", example: "18:00" },
                                endTime: { type: "string", example: "22:00" },
                                pricePerHour: { type: "number", minimum: 0 },
                                priority: { type: "integer", minimum: 0, maximum: 100 },
                                isActive: { type: "boolean" },
                            },
                        },
                        { name: "Prime Time Malam", daysOfWeek: [1, 2, 3, 4, 5, 6, 0], startTime: "18:00", endTime: "22:00", pricePerHour: 200000, priority: 10, isActive: true }
                    ),
                    responses: createdResponse(),
                },
            },
            "/api/fields/{id}/pricing-rules/{ruleId}": {
                put: {
                    tags: ["Fields"],
                    summary: "Perbarui aturan tarif dinamis",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID lapangan"), uuidParam("ruleId", "ID aturan tarif")],
                    requestBody: jsonBody({
                        type: "object",
                        required: ["name", "daysOfWeek", "startTime", "endTime", "pricePerHour"],
                        properties: {
                            name: { type: "string" },
                            daysOfWeek: { type: "array", items: { type: "integer" } },
                            startTime: { type: "string" },
                            endTime: { type: "string" },
                            pricePerHour: { type: "number" },
                            priority: { type: "integer" },
                            isActive: { type: "boolean" },
                        },
                    }),
                    responses: okResponse(),
                },
                delete: {
                    tags: ["Fields"],
                    summary: "Hapus aturan tarif dinamis",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID lapangan"), uuidParam("ruleId", "ID aturan tarif")],
                    responses: okResponse(),
                },
            },
            "/api/fields/photos/{photoId}": {
                delete: {
                    tags: ["Fields"],
                    summary: "Hapus foto galeri lapangan",
                    security: authRequired,
                    parameters: [uuidParam("photoId", "ID foto lapangan")],
                    responses: okResponse(),
                },
            },

            // ================= BOOKINGS & REFUNDS =================
            "/api/bookings": {
                get: {
                    tags: ["Bookings & Refunds"],
                    summary: "Daftar pemesanan (User melihat miliknya, Admin melihat semua)",
                    security: authRequired,
                    parameters: [
                        ...paginationParams,
                        { name: "status", in: "query", schema: { type: "string" }, description: "PENDING,CONFIRMED,CANCELLED,COMPLETED,NO_SHOW" },
                        { name: "paymentStatus", in: "query", schema: { type: "string" }, description: "PENDING,PAID,EXPIRED,FAILED" },
                    ],
                    responses: okResponse(),
                },
                post: {
                    tags: ["Bookings & Refunds"],
                    summary: "Buat pemesanan lapangan baru (dengan validasi anti double booking + Midtrans Snap)",
                    security: authRequired,
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["fieldId", "bookingDate", "startTime"],
                            properties: {
                                fieldId: { type: "string", format: "uuid" },
                                bookingDate: { type: "string", format: "date", example: "2026-12-20" },
                                startTime: { type: "string", example: "19:00" },
                                duration: { type: "integer", minimum: 1, maximum: 24, default: 1 },
                            },
                        },
                        {
                            fieldId: "00000000-0000-0000-0000-000000000000",
                            bookingDate: "2026-12-20",
                            startTime: "19:00",
                            duration: 2,
                        }
                    ),
                    responses: {
                        ...createdResponse("Pemesanan berhasil dibuat dan mengembalikan snapToken Midtrans"),
                        "409": { description: "Slot waktu bentrok (double booking dicegah)" },
                    },
                },
            },
            "/api/bookings/{bookingId}": {
                get: {
                    tags: ["Bookings & Refunds"],
                    summary: "Detail transaksi pemesanan, QR tiket, riwayat reschedule, dan refund",
                    security: authRequired,
                    parameters: [uuidParam("bookingId", "ID pemesanan")],
                    responses: okResponse(),
                },
            },
            "/api/bookings/{bookingId}/confirm": {
                post: {
                    tags: ["Bookings & Refunds"],
                    summary: "Konfirmasi manual pemesanan (Admin)",
                    security: authRequired,
                    parameters: [uuidParam("bookingId", "ID pemesanan")],
                    responses: okResponse(),
                },
            },
            "/api/bookings/{bookingId}/cancel": {
                post: {
                    tags: ["Bookings & Refunds"],
                    summary: "Batalkan pemesanan dan ajukan refund (jika memenuhi batas waktu)",
                    security: authRequired,
                    parameters: [uuidParam("bookingId", "ID pemesanan")],
                    requestBody: jsonBody(
                        {
                            type: "object",
                            properties: {
                                reason: { type: "string", maxLength: 500 },
                                bankName: { type: "string" },
                                accountNumber: { type: "string" },
                                accountHolderName: { type: "string" },
                            },
                        },
                        { reason: "Perubahan jadwal tim", bankName: "BCA", accountNumber: "1234567890", accountHolderName: "Andi Pratama" }
                    ),
                    responses: okResponse(),
                },
            },
            "/api/bookings/{bookingId}/refund-account": {
                put: {
                    tags: ["Bookings & Refunds"],
                    summary: "Lengkapi rekening / e-wallet tujuan pengembalian dana",
                    security: authRequired,
                    parameters: [uuidParam("bookingId", "ID pemesanan")],
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["bankName", "accountNumber", "accountHolderName"],
                            properties: {
                                bankName: { type: "string" },
                                accountNumber: { type: "string" },
                                accountHolderName: { type: "string" },
                            },
                        },
                        { bankName: "BCA", accountNumber: "1234567890", accountHolderName: "Andi Pratama" }
                    ),
                    responses: okResponse(),
                },
            },
            "/api/bookings/{bookingId}/reschedule": {
                post: {
                    tags: ["Bookings & Refunds"],
                    summary: "Ajukan perubahan jadwal (maks. 1x, minimal H-24 jam)",
                    security: authRequired,
                    parameters: [uuidParam("bookingId", "ID pemesanan")],
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["bookingDate", "startTime"],
                            properties: {
                                bookingDate: { type: "string", format: "date" },
                                startTime: { type: "string", example: "17:00" },
                                reason: { type: "string" },
                            },
                        },
                        { bookingDate: "2026-12-21", startTime: "17:00", reason: "Ada acara keluarga" }
                    ),
                    responses: createdResponse(),
                },
            },
            "/api/bookings/{bookingId}/reschedule/{requestId}/cancel": {
                post: {
                    tags: ["Bookings & Refunds"],
                    summary: "Batalkan pengajuan perubahan jadwal yang masih PENDING",
                    security: authRequired,
                    parameters: [uuidParam("bookingId", "ID pemesanan"), uuidParam("requestId", "ID pengajuan ubah jadwal")],
                    responses: okResponse(),
                },
            },
            "/api/bookings/refunds/admin": {
                get: {
                    tags: ["Bookings & Refunds"],
                    summary: "Daftar antrean pengembalian dana (Admin)",
                    security: authRequired,
                    parameters: [
                        ...paginationParams.slice(0, 3),
                        { name: "status", in: "query", schema: { type: "string" }, description: "PENDING,PROCESSED" },
                    ],
                    responses: okResponse(),
                },
            },
            "/api/bookings/refunds/{refundId}/process": {
                put: {
                    tags: ["Bookings & Refunds"],
                    summary: "Tandai transfer refund telah selesai diproses (Admin)",
                    security: authRequired,
                    parameters: [uuidParam("refundId", "ID refund")],
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["refundReference"],
                            properties: {
                                refundReference: { type: "string" },
                                adminNote: { type: "string" },
                            },
                        },
                        { refundReference: "TRF-BCA-20261220-001", adminNote: "Transfer via m-banking BCA selesai." }
                    ),
                    responses: okResponse(),
                },
            },

            // ================= RENTER PORTAL =================
            "/api/renter/public": {
                get: {
                    tags: ["Renter Portal"],
                    summary: "Direktori publik mitra pengelola tempat olahraga",
                    parameters: paginationParams,
                    responses: okResponse(),
                },
            },
            "/api/renter/public/{id}": {
                get: {
                    tags: ["Renter Portal"],
                    summary: "Profil publik mitra beserta daftar venue yang dikelola",
                    parameters: [uuidParam("id", "ID mitra (renter)")],
                    responses: okResponse(),
                },
            },
            "/api/renter/revenue": {
                get: {
                    tags: ["Renter Portal"],
                    summary: "Analitik pendapatan & performa lapangan mitra",
                    security: authRequired,
                    parameters: [
                        { name: "period", in: "query", schema: { type: "string", enum: ["all", "7d", "30d", "this_month", "last_month"], default: "this_month" } },
                        { name: "venueId", in: "query", schema: { type: "string", format: "uuid" } },
                    ],
                    responses: okResponse(),
                },
            },
            "/api/renter/venues": {
                get: { tags: ["Renter Portal"], summary: "Daftar venue milik mitra", security: authRequired, responses: okResponse() },
            },
            "/api/renter/venues/count": {
                get: { tags: ["Renter Portal"], summary: "Jumlah venue milik mitra", security: authRequired, responses: okResponse() },
            },
            "/api/renter/venues/pagination": {
                get: { tags: ["Renter Portal"], summary: "Daftar venue milik mitra dengan paginasi", security: authRequired, parameters: paginationParams, responses: okResponse() },
            },
            "/api/renter/venues/{id}": {
                get: { tags: ["Renter Portal"], summary: "Detail venue milik mitra", security: authRequired, parameters: [uuidParam("id", "ID venue")], responses: okResponse() },
            },
            "/api/renter/fields": {
                get: { tags: ["Renter Portal"], summary: "Daftar lapangan milik mitra", security: authRequired, responses: okResponse() },
            },
            "/api/renter/fields/count": {
                get: { tags: ["Renter Portal"], summary: "Jumlah lapangan milik mitra", security: authRequired, responses: okResponse() },
            },
            "/api/renter/fields/{id}": {
                get: { tags: ["Renter Portal"], summary: "Detail lapangan milik mitra", security: authRequired, parameters: [uuidParam("id", "ID lapangan")], responses: okResponse() },
            },
            "/api/renter/bookings": {
                get: { tags: ["Renter Portal"], summary: "Daftar pemesanan masuk milik mitra", security: authRequired, responses: okResponse() },
            },
            "/api/renter/bookings/count": {
                get: { tags: ["Renter Portal"], summary: "Jumlah pemesanan masuk milik mitra", security: authRequired, responses: okResponse() },
            },
            "/api/renter/bookings/pagination": {
                get: { tags: ["Renter Portal"], summary: "Daftar pemesanan masuk mitra dengan paginasi", security: authRequired, parameters: paginationParams, responses: okResponse() },
            },
            "/api/renter/bookings/check-in": {
                post: {
                    tags: ["Renter Portal"],
                    summary: "Verifikasi kehadiran pemain via kode QR / kode tiket",
                    security: authRequired,
                    requestBody: jsonBody({ type: "object", required: ["code"], properties: { code: { type: "string" } } }, { code: "B6C2122E" }),
                    responses: okResponse("Check-in berhasil dicatat"),
                },
            },
            "/api/renter/bookings/{id}": {
                get: { tags: ["Renter Portal"], summary: "Detail pemesanan milik mitra", security: authRequired, parameters: [uuidParam("id", "ID pemesanan")], responses: okResponse() },
            },
            "/api/renter/bookings/{id}/confirm": {
                put: { tags: ["Renter Portal"], summary: "Konfirmasi pemesanan oleh mitra", security: authRequired, parameters: [uuidParam("id", "ID pemesanan")], responses: okResponse() },
            },
            "/api/renter/bookings/{id}/cancel": {
                put: {
                    tags: ["Renter Portal"],
                    summary: "Batalkan pemesanan pelanggan oleh mitra (memicu refund 100%)",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID pemesanan")],
                    requestBody: jsonBody({ type: "object", required: ["reason"], properties: { reason: { type: "string", minLength: 5, maxLength: 500 } } }, { reason: "Hujan deras dan petir, lapangan outdoor tidak aman." }),
                    responses: okResponse(),
                },
            },
            "/api/renter/bookings/{id}/complete": {
                put: { tags: ["Renter Portal"], summary: "Tandai sesi pemesanan selesai", security: authRequired, parameters: [uuidParam("id", "ID pemesanan")], responses: okResponse() },
            },
            "/api/renter/reschedules": {
                get: {
                    tags: ["Renter Portal"],
                    summary: "Daftar pengajuan ubah jadwal dari pelanggan",
                    security: authRequired,
                    parameters: [
                        ...paginationParams.slice(0, 3),
                        { name: "status", in: "query", schema: { type: "string" }, description: "PENDING,APPROVED,REJECTED,CANCELLED,EXPIRED" },
                    ],
                    responses: okResponse(),
                },
            },
            "/api/renter/reschedules/{id}/approve": {
                put: { tags: ["Renter Portal"], summary: "Setujui pengajuan ubah jadwal pelanggan", security: authRequired, parameters: [uuidParam("id", "ID pengajuan ubah jadwal")], responses: okResponse() },
            },
            "/api/renter/reschedules/{id}/reject": {
                put: {
                    tags: ["Renter Portal"],
                    summary: "Tolak pengajuan ubah jadwal pelanggan",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID pengajuan ubah jadwal")],
                    requestBody: jsonBody({ type: "object", required: ["rejectionReason"], properties: { rejectionReason: { type: "string" } } }, { rejectionReason: "Slot tujuan sudah dipakai turnamen internal." }),
                    responses: okResponse(),
                },
            },

            // ================= PAYMENTS =================
            "/api/payments/midtrans-notification": {
                post: {
                    tags: ["Payments"],
                    summary: "Webhook notifikasi pembayaran Midtrans Snap",
                    description: "Menerima callback status transaksi (`settlement`, `capture`, `expire`, `cancel`, `deny`) dari server Midtrans dengan verifikasi SHA-512 signature.",
                    requestBody: jsonBody({ type: "object" }),
                    responses: okResponse(),
                },
            },
            "/api/payments/finish": {
                get: { tags: ["Payments"], summary: "Redirect selesai pembayaran Midtrans", responses: { "302": { description: "Redirect ke halaman frontend" } } },
            },
            "/api/payments/unfinish": {
                get: { tags: ["Payments"], summary: "Redirect pembayaran belum selesai Midtrans", responses: { "302": { description: "Redirect ke halaman frontend" } } },
            },
            "/api/payments/error": {
                get: { tags: ["Payments"], summary: "Redirect pembayaran gagal Midtrans", responses: { "302": { description: "Redirect ke halaman frontend" } } },
            },

            // ================= REVIEWS =================
            "/api/reviews": {
                post: {
                    tags: ["Reviews"],
                    summary: "Kirim ulasan & rating untuk pemesanan selesai",
                    security: authRequired,
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["bookingId", "rating"],
                            properties: {
                                bookingId: { type: "string", format: "uuid" },
                                rating: { type: "integer", minimum: 1, maximum: 5 },
                                comment: { type: "string" },
                            },
                        },
                        { bookingId: "00000000-0000-0000-0000-000000000000", rating: 5, comment: "Lapangan bersih dan pencahayaan sangat terang." }
                    ),
                    responses: createdResponse(),
                },
            },
            "/api/reviews/fields/{fieldId}": {
                get: {
                    tags: ["Reviews"],
                    summary: "Daftar ulasan publik untuk satu lapangan",
                    parameters: [
                        uuidParam("fieldId", "ID lapangan"),
                        ...paginationParams.slice(0, 2),
                        { name: "ratings", in: "query", schema: { type: "string" }, description: "Filter bintang (mis. 5 atau 4)" },
                    ],
                    responses: okResponse(),
                },
            },

            // ================= REPORTS =================
            "/api/reports": {
                post: {
                    tags: ["Reports"],
                    summary: "Buat tiket laporan kendala baru",
                    security: authRequired,
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["subject", "description", "category"],
                            properties: {
                                subject: { type: "string", maxLength: 100 },
                                description: { type: "string" },
                                category: { type: "string", enum: ["SCAM", "TECHNICAL", "PAYMENT", "OTHER"] },
                                attachmentUrl: { type: "string", format: "uri" },
                            },
                        },
                        { subject: "Pembayaran QRIS belum terkonfirmasi", description: "Saldo sudah terpotong tetapi status masih PENDING.", category: "PAYMENT" }
                    ),
                    responses: createdResponse(),
                },
            },
            "/api/reports/my": {
                get: { tags: ["Reports"], summary: "Daftar tiket laporan milik pengguna aktif", security: authRequired, responses: okResponse() },
            },
            "/api/reports/{id}": {
                get: { tags: ["Reports"], summary: "Detail tiket laporan beserta riwayat balasan", security: authRequired, parameters: [uuidParam("id", "ID laporan")], responses: okResponse() },
            },
            "/api/reports/{id}/reply": {
                post: {
                    tags: ["Reports"],
                    summary: "Kirim balasan pada tiket laporan",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID laporan")],
                    requestBody: jsonBody(
                        { type: "object", required: ["message"], properties: { message: { type: "string" }, attachmentUrl: { type: "string", format: "uri" } } },
                        { message: "Berikut bukti transaksi saya." }
                    ),
                    responses: createdResponse(),
                },
            },
            "/api/admin/reports": {
                get: {
                    tags: ["Reports"],
                    summary: "Daftar seluruh tiket pengaduan (Admin)",
                    security: authRequired,
                    parameters: [
                        ...paginationParams,
                        { name: "status", in: "query", schema: { type: "string" }, description: "PENDING,IN_PROGRESS,RESOLVED" },
                        { name: "category", in: "query", schema: { type: "string" }, description: "SCAM,TECHNICAL,PAYMENT,OTHER" },
                    ],
                    responses: okResponse(),
                },
            },
            "/api/admin/reports/{id}/resolve": {
                patch: { tags: ["Reports"], summary: "Tandai tiket laporan selesai (Admin)", security: authRequired, parameters: [uuidParam("id", "ID laporan")], responses: okResponse() },
            },
            "/api/admin/reports/{id}/reopen": {
                patch: { tags: ["Reports"], summary: "Buka kembali tiket laporan (Admin)", security: authRequired, parameters: [uuidParam("id", "ID laporan")], responses: okResponse() },
            },

            // ================= DASHBOARD =================
            "/api/dashboard/admin-stats": {
                get: { tags: ["Dashboard"], summary: "Statistik ringkas platform (Admin)", security: authRequired, responses: okResponse() },
            },
            "/api/dashboard/renter-stats": {
                get: { tags: ["Dashboard"], summary: "Statistik ringkas bisnis mitra (Renter)", security: authRequired, responses: okResponse() },
            },
            "/api/dashboard/chart-data": {
                get: {
                    tags: ["Dashboard"],
                    summary: "Data grafik tren pendapatan & pemesanan",
                    security: authRequired,
                    parameters: [{ name: "range", in: "query", schema: { type: "string", enum: ["7d", "30d", "12m"], default: "7d" } }],
                    responses: okResponse(),
                },
            },

            // ================= USERS (ADMIN) =================
            "/api/users": {
                get: {
                    tags: ["Users (Admin)"],
                    summary: "Daftar seluruh pengguna platform (Admin)",
                    security: authRequired,
                    parameters: [
                        ...paginationParams,
                        { name: "role", in: "query", schema: { type: "string" }, description: "USER,RENTER,ADMIN" },
                        { name: "isVerified", in: "query", schema: { type: "string" } },
                    ],
                    responses: okResponse(),
                },
                post: {
                    tags: ["Users (Admin)"],
                    summary: "Tambah pengguna baru (Admin)",
                    security: authRequired,
                    requestBody: jsonBody(
                        {
                            type: "object",
                            required: ["fullName", "email", "password"],
                            properties: {
                                fullName: { type: "string", minLength: 2 },
                                email: { type: "string", format: "email" },
                                password: { type: "string", minLength: 8 },
                                role: { type: "string", enum: ["USER", "RENTER", "ADMIN"], default: "USER" },
                            },
                        },
                        { fullName: "Budi Santoso", email: "budi@example.com", password: "Password123!", role: "RENTER" }
                    ),
                    responses: createdResponse(),
                },
            },
            "/api/users/{id}": {
                get: { tags: ["Users (Admin)"], summary: "Detail pengguna berdasarkan ID (Admin)", security: authRequired, parameters: [uuidParam("id", "ID pengguna")], responses: okResponse() },
                put: {
                    tags: ["Users (Admin)"],
                    summary: "Perbarui data pengguna (Admin)",
                    security: authRequired,
                    parameters: [uuidParam("id", "ID pengguna")],
                    requestBody: jsonBody({
                        type: "object",
                        properties: {
                            fullName: { type: "string" },
                            email: { type: "string", format: "email" },
                            role: { type: "string", enum: ["USER", "RENTER", "ADMIN"] },
                        },
                    }),
                    responses: okResponse(),
                },
                delete: { tags: ["Users (Admin)"], summary: "Hapus pengguna (Admin)", security: authRequired, parameters: [uuidParam("id", "ID pengguna")], responses: okResponse() },
            },
            "/api/users/multiple": {
                post: {
                    tags: ["Users (Admin)"],
                    summary: "Hapus beberapa pengguna sekaligus (Admin)",
                    security: authRequired,
                    requestBody: jsonBody({
                        type: "object",
                        required: ["ids"],
                        properties: { ids: { type: "array", items: { type: "string", format: "uuid" } } },
                    }),
                    responses: okResponse(),
                },
            },

            // ================= UPLOADS =================
            "/api/uploads/venue/{venueId}/photos": {
                post: {
                    tags: ["Uploads"],
                    summary: "Unggah foto galeri venue (maks. 5 berkas, ImageKit CDN)",
                    security: authRequired,
                    parameters: [uuidParam("venueId", "ID venue")],
                    requestBody: multipartBody("photos", true),
                    responses: createdResponse(),
                },
            },
            "/api/uploads/field/{fieldId}/photos": {
                post: {
                    tags: ["Uploads"],
                    summary: "Unggah foto galeri lapangan (maks. 5 berkas, ImageKit CDN)",
                    security: authRequired,
                    parameters: [uuidParam("fieldId", "ID lapangan")],
                    requestBody: multipartBody("photos", true),
                    responses: createdResponse(),
                },
            },
            "/api/uploads/profile/photo": {
                post: {
                    tags: ["Uploads"],
                    summary: "Unggah foto profil pengguna",
                    security: authRequired,
                    requestBody: multipartBody("photo", false),
                    responses: okResponse(),
                },
            },
            "/api/uploads/company-logo": {
                post: {
                    tags: ["Uploads"],
                    summary: "Unggah logo bisnis mitra (Renter)",
                    security: authRequired,
                    requestBody: multipartBody("logo", false),
                    responses: okResponse(),
                },
            },
            "/api/uploads/report-attachment": {
                post: {
                    tags: ["Uploads"],
                    summary: "Unggah lampiran bukti gambar laporan kendala",
                    security: authRequired,
                    requestBody: multipartBody("file", false),
                    responses: okResponse(),
                },
            },
        },
    };
}
