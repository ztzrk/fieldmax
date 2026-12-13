import {
    BlockReason,
    BookingStatus,
    PaymentStatus,
    Prisma,
    PrismaClient,
    RefundStatus,
    ReportCategory,
    ReportStatus,
    RescheduleStatus,
    UserRole,
} from "@prisma/client";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

type Scale = "SMALL" | "MEDIUM" | "LARGE";

interface PricingRuleDef {
    name: string;
    daysOfWeek: number[];
    startMinute: number;
    endMinute: number;
    pricePerHour: number;
    priority: number;
    isActive: boolean;
}

interface PriceBreakdownSlot {
    startTime: string;
    endTime: string;
    startMinute: number;
    endMinute: number;
    pricePerHour: number;
    tierName: string | null;
}

function minutesToHHMM(minutes: number): string {
    const h = Math.floor(minutes / 60)
        .toString()
        .padStart(2, "0");
    const m = (minutes % 60).toString().padStart(2, "0");
    return `${h}:${m}`;
}

function minutesToPrismaTime(minutes: number): Date {
    const normalized = minutes >= 1440 ? 0 : minutes;
    const h = Math.floor(normalized / 60)
        .toString()
        .padStart(2, "0");
    const m = (normalized % 60).toString().padStart(2, "0");
    return new Date(`1970-01-01T${h}:${m}:00.000Z`);
}

function computeBookingPricing(
    basePrice: number,
    rules: PricingRuleDef[],
    dayOfWeek: number,
    startMinute: number,
    durationHours: number
): { totalPrice: number; breakdown: PriceBreakdownSlot[] } {
    const sortedRules = [...rules]
        .filter((r) => r.isActive)
        .sort((a, b) => b.priority - a.priority);

    const breakdown: PriceBreakdownSlot[] = [];
    let totalPrice = 0;

    for (let i = 0; i < durationHours; i++) {
        const sMin = startMinute + i * 60;
        const eMin = sMin + 60;
        const matched = sortedRules.find(
            (r) =>
                r.daysOfWeek.includes(dayOfWeek) &&
                r.startMinute <= sMin &&
                r.endMinute >= eMin
        );
        const price = matched ? matched.pricePerHour : basePrice;
        totalPrice += price;
        breakdown.push({
            startTime: minutesToHHMM(sMin),
            endTime: minutesToHHMM(eMin),
            startMinute: sMin,
            endMinute: eMin,
            pricePerHour: price,
            tierName: matched ? matched.name : null,
        });
    }

    return { totalPrice, breakdown };
}

function wibDateOnly(daysOffset: number): Date {
    const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
    nowWib.setUTCDate(nowWib.getUTCDate() + daysOffset);
    const dateStr = nowWib.toISOString().split("T")[0];
    return new Date(`${dateStr}T00:00:00.000Z`);
}

function combineWibTimestamp(dateObj: Date, minuteOffset: number): Date {
    const dateStr = dateObj.toISOString().split("T")[0];
    const base = new Date(`${dateStr}T00:00:00.000+07:00`);
    return new Date(base.getTime() + minuteOffset * 60 * 1000);
}

export async function seedSimulation(scale: Scale = "LARGE") {
    const envScale = process.env.SEED_SCALE as Scale;
    const FINAL_SCALE = envScale || scale;

    const CONFIG = {
        SMALL: {
            customers: 40,
            renters: 10,
            venuesPerRenter: { min: 1, max: 2 },
            fieldsPerVenue: { min: 2, max: 3 },
            bookingsPerField: { min: 60, max: 100 },
            demoFieldBookings: 240,
            reports: 15,
        },
        MEDIUM: {
            customers: 120,
            renters: 25,
            venuesPerRenter: { min: 2, max: 3 },
            fieldsPerVenue: { min: 3, max: 4 },
            bookingsPerField: { min: 120, max: 190 },
            demoFieldBookings: 420,
            reports: 45,
        },
        LARGE: {
            customers: 360,
            renters: 40,
            venuesPerRenter: { min: 2, max: 3 },
            fieldsPerVenue: { min: 3, max: 5 },
            bookingsPerField: { min: 160, max: 260 },
            demoFieldBookings: 560,
            reports: 120,
        },
    };

    const SETTINGS = CONFIG[FINAL_SCALE];

    console.log(`\n🚀 MEMULAI SEED SIMULASI FIELDMAX [SKALA: ${FINAL_SCALE}]`);
    console.log(`   - Pelanggan (Users): ${SETTINGS.customers} + demo user`);
    console.log(`   - Mitra Pengelola (Renters): ${SETTINGS.renters} + demo renter`);
    console.log(`   - Fitur tercakup: Jadwal 3 lapis, Tarif Dinamis, Maintenance, Reschedule, Refund & Check-In\n`);

    // --- DATA CONSTANTS (LOCALIZED INDONESIA) ---
    const idFirstNames = [
        "Andi", "Muhammad", "Ahmad", "Budi", "Rizky", "Fajar", "Dimas", "Bayu",
        "Hendra", "Ilham", "Wahyu", "Aditya", "Putra", "Reza", "Farhan", "Rian",
        "Siti", "Nur", "Dewi", "Putri", "Anisa", "Rina", "Maya", "Fitri", "Indah",
        "Tari", "Mega", "Dian", "Ayu", "Nurlina", "Taufik", "Zul", "Fikri", "Hafiz",
    ];

    const idLastNames = [
        "Pratama", "Saputra", "Wijaya", "Hidayat", "Santoso", "Kusuma", "Wibowo",
        "Nugroho", "Firmansyah", "Siregar", "Nasution", "Lubis", "Pasaribu", "Harahap",
        "Pattimura", "Makmur", "Syam", "Mappasere", "Bachtiar", "Sulaeman", "Gunawan",
        "Kurniawan", "Setiawan", "Utomo", "Ramadhan", "Mustofa", "Subagyo", "Alamsyah",
    ];

    const idCompanyPrefixes = ["PT", "CV", "GOR", "Klub", "Sentra Olahraga"];
    const idCompanyNames = [
        "Bintang Sport Nusantara", "Juara Bersama Perkasa", "Prima Sejahtera Sport",
        "Kencana Olahraga Mandiri", "Cahaya Bugar Abadi", "Garuda Sportindo Utama",
        "Makassar Futsal Zone", "Celebes Sport Arena", "Nusantara Mini Soccer",
        "Andalas Champion Hub", "Sultan Sport Complex", "Panakkukang Athletic Club",
        "Jawa Sportindo Jaya", "Khatulistiwa Sport Center", "Pahlawan Arena Mandiri",
    ];

    const idStreetNames = [
        "Jl. Perintis Kemerdekaan", "Jl. AP Pettarani", "Jl. Urip Sumoharjo",
        "Jl. Boulevard Panakkukang", "Jl. Sultan Alauddin", "Jl. Jenderal Sudirman",
        "Jl. Gatot Subroto", "Jl. Dago Asri", "Jl. HR Muhammad", "Jl. Malioboro",
        "Jl. Sunset Road", "Jl. Gajah Mada", "Jl. Diponegoro", "Jl. Pemuda",
        "Jl. Ratulangi", "Jl. Pengayoman", "Jl. Hertasning",
    ];

    const cities = [
        {
            name: "Makassar",
            province: "Sulawesi Selatan",
            districts: ["Tamalanrea", "Panakkukang", "Bontoala", "Ujung Pandang", "Rappocini", "Manggala", "Mariso"],
        },
        {
            name: "Jakarta",
            province: "DKI Jakarta",
            districts: ["Senayan", "Kemang", "Tebet", "Menteng", "Pluit", "Kelapa Gading", "Pondok Indah"],
        },
        {
            name: "Bandung",
            province: "Jawa Barat",
            districts: ["Dago", "Buah Batu", "Cibaduyut", "Lembang", "Setiabudi", "Antapani"],
        },
        {
            name: "Surabaya",
            province: "Jawa Timur",
            districts: ["Tegalsari", "Gubeng", "Wonokromo", "Sukolilo", "Rungkut"],
        },
        {
            name: "Bali",
            province: "Bali",
            districts: ["Canggu", "Seminyak", "Ubud", "Kuta", "Denpasar", "Sanur"],
        },
        {
            name: "Yogyakarta",
            province: "DIY",
            districts: ["Malioboro", "Sleman", "Bantul", "Depok"],
        },
        {
            name: "Medan",
            province: "Sumatera Utara",
            districts: ["Medan Baru", "Medan Kota", "Helvetia"],
        },
    ];

    const venuePhotoPool = [
        "https://images.unsplash.com/photo-1577223625816-7546f13df25d?q=80&w=1000&auto=format&fit=crop",
        "https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?q=80&w=1000&auto=format&fit=crop",
        "https://images.unsplash.com/photo-1529900748604-07564a03e7a6?q=80&w=1000&auto=format&fit=crop",
        "https://images.unsplash.com/photo-1574629810360-7efbbe195018?q=80&w=1000&auto=format&fit=crop",
        "https://images.unsplash.com/photo-1575361204480-aadea25e6e68?q=80&w=1000&auto=format&fit=crop",
        "https://images.unsplash.com/photo-1517649763962-0c623066013b?q=80&w=1000&auto=format&fit=crop",
        "https://images.unsplash.com/photo-1504450874802-0ba2bcd9b5ae?q=80&w=1000&auto=format&fit=crop",
        "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=1000&auto=format&fit=crop",
        "https://images.unsplash.com/photo-1515523110800-9415d13b84a8?q=80&w=1000&auto=format&fit=crop",
        "https://images.unsplash.com/photo-1613918431703-aa50889e3be9?q=80&w=1000&auto=format&fit=crop",
    ];

    const sportPhotoPools: Record<string, string[]> = {
        futsal: [
            "https://images.unsplash.com/photo-1577223625816-7546f13df25d?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1574629810360-7efbbe195018?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1529900748604-07564a03e7a6?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1575361204480-aadea25e6e68?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1518604666860-9ed391f76460?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1551958219-acbc608c6377?q=80&w=1000&auto=format&fit=crop",
        ],
        "mini soccer": [
            "https://images.unsplash.com/photo-1529900748604-07564a03e7a6?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1575361204480-aadea25e6e68?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1574629810360-7efbbe195018?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1518604666860-9ed391f76460?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1577223625816-7546f13df25d?q=80&w=1000&auto=format&fit=crop",
        ],
        badminton: [
            "https://images.unsplash.com/photo-1613918431703-aa50889e3be9?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1521537634581-0dced2fee2ef?q=80&w=1000&auto=format&fit=crop",
        ],
        basketball: [
            "https://images.unsplash.com/photo-1504450874802-0ba2bcd9b5ae?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1519861531473-9200262188bf?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1515523110800-9415d13b84a8?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1505666287802-931dc83948e9?q=80&w=1000&auto=format&fit=crop",
        ],
        tennis: [
            "https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1554068865-24cecd4e34b8?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1622279457486-62dcc4a431d6?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1535131749006-b7f58c99034b?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?q=80&w=1000&auto=format&fit=crop",
        ],
        volleyball: [
            "https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1592656094267-764a45160876?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1517649763962-0c623066013b?q=80&w=1000&auto=format&fit=crop",
        ],
        "table tennis": [
            "https://images.unsplash.com/photo-1534158914592-062992fbe900?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1609710228159-0fa9bd7c0827?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1517649763962-0c623066013b?q=80&w=1000&auto=format&fit=crop",
        ],
        swimming: [
            "https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1519315901367-f34ff9154487?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1530549387789-4c1017266635?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1560090995-01632a28895b?q=80&w=1000&auto=format&fit=crop",
        ],
        gym: [
            "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1571902943202-507ec2618e8f?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1540497077202-7c8a3999166f?q=80&w=1000&auto=format&fit=crop",
        ],
        squash: [
            "https://images.unsplash.com/photo-1554068865-24cecd4e34b8?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?q=80&w=1000&auto=format&fit=crop",
            "https://images.unsplash.com/photo-1613918431703-aa50889e3be9?q=80&w=1000&auto=format&fit=crop",
        ],
    };

    const pickUniquePhotos = (pool: string[], count: number): string[] => {
        const shuffled = [...pool].sort(() => Math.random() - 0.5);
        return shuffled.slice(0, Math.min(count, shuffled.length));
    };

    const getFieldPhotosForSport = (sportName: string, count: number) => {
        const key = sportName.toLowerCase();
        const matchedKey = Object.keys(sportPhotoPools).find((k) =>
            key.includes(k)
        );
        const pool = matchedKey ? sportPhotoPools[matchedKey] : venuePhotoPool;
        return pickUniquePhotos(pool, count).map((url, idx) => ({
            url,
            isFeatured: idx === 0,
        }));
    };

    const getVenuePhotos = (count: number) =>
        pickUniquePhotos(venuePhotoPool, count).map((url, idx) => ({
            url,
            isFeatured: idx === 0,
        }));

    const bankOptions = [
        { bank: "BCA", prefix: "8290" },
        { bank: "Mandiri", prefix: "13700" },
        { bank: "BRI", prefix: "0341" },
        { bank: "BNI", prefix: "0892" },
        { bank: "GoPay", prefix: "0812" },
        { bank: "DANA", prefix: "0852" },
    ];

    const idReviewTemplates = [
        { text: "Lapangan sangat bagus, rumput sintetisnya empuk dan bersih banget. Pasti bakal sewa lagi!", rating: 5 },
        { text: "Penerangan malam hari terang benderang. Parkiran luas, toilet bersih, adminnya juga sangat ramah.", rating: 5 },
        { text: "Fasilitas lengkap ada mushola dan kantin. Suasana main enak banget bareng teman-teman.", rating: 5 },
        { text: "Kualitas karpet lapangan badminton luar biasa, tidak licin sama sekali. Mantap!", rating: 5 },
        { text: "Tempat favorit tim kami untuk sparring mingguan. Sangat direkomendasikan!", rating: 5 },
        { text: "Pelayanan profesional, proses check-in cepat lewat aplikasi FieldMax tanpa ribet.", rating: 5 },
        { text: "Jaring gawang dan garis lapangan sangat terawat. Main futsal jadi makin seru!", rating: 5 },
        { text: "Lapangan bagus dan terawat. Hanya saja parkiran mobil agak padat kalau weekend.", rating: 4 },
        { text: "Secara umum nyaman, ruang ganti bersih. Harganya cukup bersahabat untuk mahasiswa.", rating: 4 },
        { text: "Lampu lapangan cukup terang, cuma sirkulasi udara pas main siang hari agak hangat.", rating: 4 },
        { text: "Fasilitas oke, bola dan rompi sewaannya dalam kondisi bersih dan wangi.", rating: 4 },
        { text: "Akses lokasi strategis di pinggir jalan utama, lapangan rata dan nyaman untuk lari.", rating: 4 },
        { text: "Lapangan lumayan oke untuk main santai, tapi toiletnya perlu lebih sering dibersihkan.", rating: 3 },
        { text: "Garis lapangannya agak mulai pudar, semoga pihak pengelola segera mengecat ulang.", rating: 3 },
        { text: "Standar saja, harga sebanding dengan fasilitas yang didapat. Cukup lumayan.", rating: 3 },
        { text: "Lantai lapangan agak licin di bagian dekat garis pinggir. Tolong diperhatikan keselamatannya.", rating: 2 },
        { text: "Parkirannya susah banget dan penjaga parkir kurang ramah saat diarahkan.", rating: 2 },
        { text: "Jadwal sempat tertunda karena tim sebelumnya molor dan tidak ditegur. Mohon ketegasannya.", rating: 1 },
    ];

    const rescheduleReasons = [
        "Ada jadwal rapat mendadak di kantor pada jam sebelumnya.",
        "Beberapa anggota tim baru bisa hadir lebih malam.",
        "Ingin menggeser jadwal agar berdekatan dengan sesi tim lain.",
        "Perubahan rencana kegiatan kampus pada hari tersebut.",
    ];

    const rescheduleRejectReasons = [
        "Slot waktu baru yang diajukan berbenturan dengan jadwal pemeliharaan rutin.",
        "Slot jam malam pada hari tersebut sudah dipesan tim turnamen.",
        "Jadwal baru melewati batas operasional lapangan outdoor kami.",
    ];

    const userCancelReasons = [
        "Acara tim dibatalkan karena beberapa pemain berhalangan hadir.",
        "Salah memilih tanggal saat melakukan pemesanan.",
        "Ada agenda keluarga mendadak di hari tersebut.",
    ];

    const renterCancelReasons = [
        "Hujan deras disertai petir, lapangan outdoor tidak aman digunakan.",
        "Terjadi gangguan listrik dan perbaikan lampu sorot darurat di area lapangan.",
        "Pemeliharaan mendadak pada permukaan lapangan demi keselamatan pemain.",
    ];

    const pickRandom = <T>(arr: T[]): T =>
        arr[Math.floor(Math.random() * arr.length)];
    const randomInt = (min: number, max: number) =>
        Math.floor(Math.random() * (max - min + 1)) + min;

    const getRealisticTimeSlot = (openMinute: number, closeMinute: number) => {
        const minH = Math.ceil(openMinute / 60);
        const maxH = Math.floor(closeMinute / 60) - 1;
        if (maxH < minH) return { startH: 8, duration: 1 };

        const candidates: number[] = [];
        for (let h = minH; h <= maxH; h++) {
            candidates.push(h);
        }
        const primeCandidates = candidates.filter((h) => h >= 16 && h <= 22);
        const startH =
            primeCandidates.length > 0 && Math.random() < 0.65
                ? pickRandom(primeCandidates)
                : pickRandom(candidates);

        const maxDur = Math.min(2, Math.floor((closeMinute - startH * 60) / 60));
        const duration = maxDur >= 2 && Math.random() < 0.4 ? 2 : 1;
        return { startH, duration };
    };

    async function processInChunks<T>(
        items: T[],
        chunkSize: number,
        iterator: (item: T, index: number) => Promise<any>
    ) {
        for (let i = 0; i < items.length; i += chunkSize) {
            const chunk = items.slice(i, i + chunkSize);
            await Promise.all(
                chunk.map((item, idx) => iterator(item, i + idx))
            );
            process.stdout.write(".");
        }
    }

    // 1. CLEANUP IN DEPENDENCY ORDER
    console.log("🧹 Membersihkan data lama...");
    try {
        await prisma.rescheduleRequest.deleteMany({});
        await prisma.bookingRefund.deleteMany({});
        await prisma.review.deleteMany({});
        await prisma.payment.deleteMany({});
        await prisma.booking.deleteMany({});
        await prisma.fieldBlock.deleteMany({});
        await prisma.fieldPricingRule.deleteMany({});
        await prisma.fieldSchedule.deleteMany({});
        await prisma.fieldPhoto.deleteMany({});
        await prisma.venuePhoto.deleteMany({});
        await prisma.field.deleteMany({});
        await prisma.venueSchedule.deleteMany({});
        await prisma.venue.deleteMany({});
        await prisma.userProfile.deleteMany({});
        await prisma.reportReply.deleteMany({});
        await prisma.report.deleteMany({});
        await prisma.session.deleteMany({});
        await prisma.resetToken.deleteMany({});
        await prisma.user.deleteMany({ where: { role: { not: "ADMIN" } } });
        console.log("✅ Pembersihan selesai.\n");
    } catch (e: any) {
        console.log("ℹ️ Pembersihan parsial: " + e.message);
    }

    // 2. ENSURE SPORT TYPES
    let allSportTypes = await prisma.sportType.findMany();
    if (allSportTypes.length === 0) {
        console.log("⚠️ Mengisi data jenis olahraga default...");
        const defaults = [
            "Futsal",
            "Badminton",
            "Mini Soccer",
            "Basketball",
            "Tennis",
            "Volleyball",
            "Table Tennis",
            "Swimming",
            "Gym & Fitness",
            "Squash",
        ];
        for (const name of defaults) {
            await prisma.sportType.create({ data: { name } });
        }
        allSportTypes = await prisma.sportType.findMany();
    }

    const hashedPassword = await bcrypt.hash("password", 10);

    // 3. ENSURE ADMIN & CREATE DEMO ACCOUNTS + CUSTOMERS
    const adminEmail = "admin@example.com";
    let adminUser = await prisma.user.findUnique({
        where: { email: adminEmail },
    });
    if (!adminUser) {
        adminUser = await prisma.user.create({
            data: {
                email: adminEmail,
                fullName: "Super Admin FieldMax",
                phoneNumber: "081198765432",
                password: hashedPassword,
                role: "ADMIN",
                isVerified: true,
            },
        });
        console.log("✅ Admin dibuat: admin@example.com / password");
    }

    const demoUser = await prisma.user.create({
        data: {
            email: "user@example.com",
            fullName: "Andi Pratama (Demo User)",
            phoneNumber: "081234567890",
            password: hashedPassword,
            role: "USER",
            isVerified: true,
            createdAt: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000),
        },
    });

    const demoRenter = await prisma.user.create({
        data: {
            email: "renter@example.com",
            fullName: "Budi Santoso (Demo Mitra)",
            phoneNumber: "081298765430",
            password: hashedPassword,
            role: "RENTER",
            isVerified: true,
            createdAt: new Date(Date.now() - 1150 * 24 * 60 * 60 * 1000),
            profile: {
                create: {
                    companyName: "GOR Sultan Sport Nusantara",
                    companyDescription:
                        "Kompleks olahraga unggulan di Makassar dengan fasilitas futsal, mini soccer outdoor, dan badminton indoor berstandar nasional.",
                    companyWebsite: "https://sultansport.co.id",
                    address: "Jl. Boulevard Panakkukang No. 88, Makassar",
                },
            },
        },
    });
    console.log(
        "✅ Akun Demo siap: user@example.com & renter@example.com (password: password)"
    );

    console.log(`👤 Membuat ${SETTINGS.customers} Pelanggan (Users)...`);
    const usedEmails = new Set<string>(["user@example.com"]);
    const customerData = Array.from({ length: SETTINGS.customers }).map(() => {
        const firstName = pickRandom(idFirstNames);
        const lastName = pickRandom(idLastNames);
        let email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}${randomInt(10, 9999)}@gmail.com`;
        while (usedEmails.has(email)) {
            email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}${randomInt(10, 99999)}@gmail.com`;
        }
        usedEmails.add(email);

        const userDaysAgo = randomInt(15, 1420);
        const userCreatedAt = new Date(
            Date.now() - userDaysAgo * 24 * 60 * 60 * 1000
        );

        return {
            email,
            fullName: `${firstName} ${lastName}`,
            phoneNumber: `08${pickRandom(["12", "13", "21", "22", "52", "53"])}${randomInt(10000000, 99999999)}`,
            password: hashedPassword,
            role: "USER" as UserRole,
            isVerified: true,
            createdAt: userCreatedAt,
        };
    });
    await prisma.user.createMany({ data: customerData });
    const customers = await prisma.user.findMany({ where: { role: "USER" } });
    const nonDemoCustomers = customers.filter((c) => c.id !== demoUser.id);
    const bulkCustomerPool =
        nonDemoCustomers.length > 0 ? nonDemoCustomers : customers;
    console.log("✅ Pelanggan berhasil dibuat.\n");

    let totalVenues = 0;
    let totalFields = 0;
    let totalBookings = 0;
    let totalReschedules = 0;
    let totalRefunds = 0;
    let totalBlocks = 0;

    // 4A. SEED DETERMINISTIC RICH DEMO SCENARIOS FOR demoRenter & demoUser
    console.log("🎯 Membuat skenario demo lengkap (3 lapis jadwal, tarif dinamis, maintenance, reschedule, refund)...");
    const futsalSport =
        allSportTypes.find((s) => s.name.toLowerCase().includes("futsal")) ||
        allSportTypes[0];
    const miniSoccerSport =
        allSportTypes.find((s) => s.name.toLowerCase().includes("mini")) ||
        allSportTypes[0];
    const badmintonSport =
        allSportTypes.find((s) => s.name.toLowerCase().includes("badminton")) ||
        allSportTypes[0];

    const demoVenueMain = await prisma.venue.create({
        data: {
            name: "Arena Sultan Sport Center Panakkukang",
            address: "Jl. Boulevard Panakkukang No. 88",
            city: "Makassar",
            district: "Panakkukang",
            province: "Sulawesi Selatan",
            postalCode: "90231",
            description:
                "Pusat olahraga modern buka hingga tengah malam (24:00) dengan lapangan futsal sintetis, mini soccer outdoor, dan badminton VIP.",
            renterId: demoRenter.id,
            status: "APPROVED",
            isRefundable: true,
            refundDeadlineHours: 24,
            createdAt: new Date(Date.now() - 1120 * 24 * 60 * 60 * 1000),
            schedules: {
                create: [0, 1, 2, 3, 4, 5, 6].map((day) => ({
                    dayOfWeek: day,
                    openMinute: 420,
                    closeMinute: 1440,
                    openTime: minutesToPrismaTime(420),
                    closeTime: minutesToPrismaTime(1440),
                })),
            },
            photos: {
                create: getVenuePhotos(4),
            },
        },
    });
    totalVenues++;

    // Demo Venue 2 (Pending Verification for Renter dashboard)
    await prisma.venue.create({
        data: {
            name: "GOR Sultan Cabang Tamalanrea",
            address: "Jl. Perintis Kemerdekaan Km. 10",
            city: "Makassar",
            district: "Tamalanrea",
            province: "Sulawesi Selatan",
            postalCode: "90245",
            description: "Cabang baru dekat kampus Unhas dalam tahap verifikasi.",
            renterId: demoRenter.id,
            status: "PENDING",
            isRefundable: true,
            refundDeadlineHours: 12,
            schedules: {
                create: [1, 2, 3, 4, 5, 6].map((day) => ({
                    dayOfWeek: day,
                    openMinute: 480,
                    closeMinute: 1320,
                    openTime: minutesToPrismaTime(480),
                    closeTime: minutesToPrismaTime(1320),
                })),
            },
            photos: { create: getVenuePhotos(3) },
        },
    });
    totalVenues++;

    // Demo Field 1: Futsal Sintetis (Ikut VenueSchedule 07:00-24:00 + Tarif Dinamis)
    const demoFieldFutsalRules: PricingRuleDef[] = [
        {
            name: "Weekday Jam Malam",
            daysOfWeek: [1, 2, 3, 4, 5],
            startMinute: 1080, // 18:00
            endMinute: 1440,   // 24:00
            pricePerHour: 150000,
            priority: 1,
            isActive: true,
        },
        {
            name: "Weekend Reguler",
            daysOfWeek: [0, 6],
            startMinute: 420,  // 07:00
            endMinute: 1080,   // 18:00
            pricePerHour: 130000,
            priority: 1,
            isActive: true,
        },
        {
            name: "Weekend Prime Time",
            daysOfWeek: [0, 6],
            startMinute: 1080, // 18:00
            endMinute: 1440,   // 24:00
            pricePerHour: 180000,
            priority: 2,
            isActive: true,
        },
    ];

    const demoField1 = await prisma.field.create({
        data: {
            venueId: demoVenueMain.id,
            name: "Lapangan Futsal Sintetis A (FIFA Pro)",
            description:
                "Lapangan futsal indoor rumput sintetis kualitas premium, tarif berbeda untuk siang, malam, dan akhir pekan.",
            pricePerHour: 100000,
            sportTypeId: futsalSport.id,
            status: "APPROVED",
            // Inherit Venue default policy (Refundable H-24 jam)
            isRefundable: null,
            refundDeadlineHours: null,
            photos: { create: getFieldPhotosForSport("futsal", 4) },
            pricingRules: { create: demoFieldFutsalRules },
        },
    });
    totalFields++;

    // Demo Field 2: Mini Soccer Outdoor (Override FieldSchedule tutup 18:00 + Full-day Maintenance besok!)
    const demoField2 = await prisma.field.create({
        data: {
            venueId: demoVenueMain.id,
            name: "Lapangan Mini Soccer Outdoor B",
            description:
                "Lapangan outdoor alami dengan jadwal khusus tutup pukul 18:00 (menggunakan override jadwal lapangan).",
            pricePerHour: 250000,
            sportTypeId: miniSoccerSport.id,
            status: "APPROVED",
            // Override Venue: Refundable H-48 jam (2 hari sebelum main)
            isRefundable: true,
            refundDeadlineHours: 48,
            photos: { create: getFieldPhotosForSport("mini soccer", 4) },
            schedules: {
                create: [0, 1, 2, 3, 4, 5, 6].map((day) => ({
                    dayOfWeek: day,
                    openMinute: 420,  // 07:00
                    closeMinute: 1080, // 18:00
                    openTime: minutesToPrismaTime(420),
                    closeTime: minutesToPrismaTime(1080),
                })),
            },
        },
    });
    totalFields++;

    // Demo Field 3: Badminton VIP (Override FieldSchedule 06:00-24:00 + Turnamen Block)
    const demoField3 = await prisma.field.create({
        data: {
            venueId: demoVenueMain.id,
            name: "Lapangan Badminton Karpet BWF C",
            description:
                "Lapangan badminton indoor AC penuh, buka mulai 06:00 pagi.",
            pricePerHour: 80000,
            sportTypeId: badmintonSport.id,
            status: "APPROVED",
            // Override Venue: Non-Refundable untuk pembatalan oleh pelanggan
            isRefundable: false,
            refundDeadlineHours: null,
            photos: { create: getFieldPhotosForSport("badminton", 3) },
            schedules: {
                create: [0, 1, 2, 3, 4, 5, 6].map((day) => ({
                    dayOfWeek: day,
                    openMinute: 360,  // 06:00
                    closeMinute: 1440, // 24:00
                    openTime: minutesToPrismaTime(360),
                    closeTime: minutesToPrismaTime(1440),
                })),
            },
        },
    });
    totalFields++;

    // Blocks on Demo Fields (no conflict with demo bookings below)
    await prisma.fieldBlock.createMany({
        data: [
            {
                fieldId: demoField1.id,
                blockDate: wibDateOnly(2),
                startMinute: 480, // 08:00
                endMinute: 720,   // 12:00
                isFullDay: false,
                reason: "MAINTENANCE",
                note: "Penyisiran rumput sintetis & penambahan rubber granule.",
                createdById: demoRenter.id,
            },
            {
                fieldId: demoField1.id,
                blockDate: wibDateOnly(5),
                startMinute: 1140, // 19:00
                endMinute: 1260,   // 21:00
                isFullDay: false,
                reason: "WALK_IN",
                note: "Booking rutin komunitas futsal via WhatsApp.",
                createdById: demoRenter.id,
            },
            {
                fieldId: demoField2.id,
                blockDate: wibDateOnly(1), // Besok full maintenance!
                startMinute: 0,
                endMinute: 1440,
                isFullDay: true,
                reason: "MAINTENANCE",
                note: "Perbaikan drainase & pemotongan rumput total seharian.",
                createdById: demoRenter.id,
            },
            {
                fieldId: demoField3.id,
                blockDate: wibDateOnly(7),
                startMinute: 540,  // 09:00
                endMinute: 1020,   // 17:00
                isFullDay: false,
                reason: "TOURNAMENT",
                note: "Turnamen Bulutangkis Antar Perusahaan Makassar.",
                createdById: demoRenter.id,
            },
        ],
    });
    totalBlocks += 4;

    const reservedSlots = new Set<string>();
    const markSlotReserved = (
        fieldId: string,
        bDate: Date,
        startMin: number,
        durHours: number
    ) => {
        const dStr = bDate.toISOString().split("T")[0];
        const sH = Math.floor(startMin / 60);
        for (let h = sH; h < sH + durHours; h++) {
            reservedSlots.add(`${fieldId}:${dStr}:${h}`);
        }
    };
    const isSlotFree = (
        fieldId: string,
        bDate: Date,
        startMin: number,
        durHours: number
    ) => {
        const dStr = bDate.toISOString().split("T")[0];
        const sH = Math.floor(startMin / 60);
        for (let h = sH; h < sH + durHours; h++) {
            if (reservedSlots.has(`${fieldId}:${dStr}:${h}`)) return false;
        }
        return true;
    };

    // Reserve demo FieldBlocks so random demo bookings never collide with them
    for (let h = 8; h < 12; h++) {
        reservedSlots.add(
            `${demoField1.id}:${wibDateOnly(2).toISOString().split("T")[0]}:${h}`
        );
    }
    for (let h = 19; h < 21; h++) {
        reservedSlots.add(
            `${demoField1.id}:${wibDateOnly(5).toISOString().split("T")[0]}:${h}`
        );
    }
    for (let h = 0; h < 24; h++) {
        reservedSlots.add(
            `${demoField2.id}:${wibDateOnly(1).toISOString().split("T")[0]}:${h}`
        );
    }
    for (let h = 9; h < 17; h++) {
        reservedSlots.add(
            `${demoField3.id}:${wibDateOnly(7).toISOString().split("T")[0]}:${h}`
        );
    }

    // Curated Demo Bookings for demoUser & demoRenter covering every state
    const createCuratedBooking = async (opts: {
        fieldId: string;
        basePrice: number;
        rules: PricingRuleDef[];
        daysOffset: number;
        startMinute: number;
        durationHours: number;
        status: BookingStatus;
        paymentStatus: PaymentStatus;
        checkedIn?: boolean;
        createdMinutesAgo?: number;
        rescheduleCount?: number;
        lastRescheduledAt?: Date;
        cancelledAt?: Date;
        cancelledById?: string;
        cancelledByRole?: UserRole;
        cancellationReason?: string;
        isRefundableSnapshot?: boolean;
        refundDeadlineHoursSnapshot?: number | null;
        refund?: {
            status: RefundStatus;
            bankName?: string;
            accountNumber?: string;
            accountHolderName?: string;
            refundReference?: string;
            adminNote?: string;
            processedAt?: Date;
        };
        review?: { rating: number; comment: string };
    }) => {
        const bDate = wibDateOnly(opts.daysOffset);
        const endMinute = opts.startMinute + opts.durationHours * 60;
        const { totalPrice, breakdown } = computeBookingPricing(
            opts.basePrice,
            opts.rules,
            bDate.getUTCDay(),
            opts.startMinute,
            opts.durationHours
        );
        const createdAt = opts.createdMinutesAgo
            ? new Date(Date.now() - opts.createdMinutesAgo * 60 * 1000)
            : new Date(bDate.getTime() - 3 * 24 * 60 * 60 * 1000);

        const checkedInAt = opts.checkedIn
            ? new Date(
                  combineWibTimestamp(bDate, opts.startMinute).getTime() -
                      8 * 60 * 1000
              )
            : null;

        const created = await prisma.booking.create({
            data: {
                userId: demoUser.id,
                fieldId: opts.fieldId,
                bookingDate: bDate,
                startTime: minutesToPrismaTime(opts.startMinute),
                endTime: minutesToPrismaTime(endMinute),
                startMinute: opts.startMinute,
                endMinute,
                totalPrice,
                priceBreakdown: breakdown as unknown as Prisma.InputJsonValue,
                status: opts.status,
                checkedInAt,
                rescheduleCount: opts.rescheduleCount ?? 0,
                lastRescheduledAt: opts.lastRescheduledAt ?? null,
                cancelledAt: opts.cancelledAt ?? null,
                cancelledById: opts.cancelledById ?? null,
                cancelledByRole: opts.cancelledByRole ?? null,
                cancellationReason: opts.cancellationReason ?? null,
                isRefundableSnapshot: opts.isRefundableSnapshot ?? true,
                refundDeadlineHoursSnapshot:
                    opts.isRefundableSnapshot === false
                        ? null
                        : (opts.refundDeadlineHoursSnapshot ?? 24),
                createdAt,
                payment: {
                    create: {
                        amount: totalPrice,
                        status: opts.paymentStatus,
                        createdAt,
                    },
                },
                ...(opts.refund
                    ? {
                          refund: {
                              create: {
                                  amount: totalPrice,
                                  status: opts.refund.status,
                                  bankName: opts.refund.bankName ?? null,
                                  accountNumber:
                                      opts.refund.accountNumber ?? null,
                                  accountHolderName:
                                      opts.refund.accountHolderName ?? null,
                                  refundReference:
                                      opts.refund.refundReference ?? null,
                                  adminNote: opts.refund.adminNote ?? null,
                                  processedById:
                                      opts.refund.status === "PROCESSED"
                                          ? adminUser.id
                                          : null,
                                  processedAt: opts.refund.processedAt ?? null,
                              },
                          },
                      }
                    : {}),
                ...(opts.review
                    ? {
                          review: {
                              create: {
                                  userId: demoUser.id,
                                  fieldId: opts.fieldId,
                                  rating: opts.review.rating,
                                  comment: opts.review.comment,
                              },
                          },
                      }
                    : {}),
            },
        });
        totalBookings++;
        if (opts.refund) totalRefunds++;
        if (opts.status !== "CANCELLED") {
            markSlotReserved(
                opts.fieldId,
                bDate,
                opts.startMinute,
                opts.durationHours
            );
        }
        return created;
    };

    // 1) Upcoming split-hour booking (17:00-19:00) -> eligible for Reschedule & Cancel+Refund
    await createCuratedBooking({
        fieldId: demoField1.id,
        basePrice: 100000,
        rules: demoFieldFutsalRules,
        daysOffset: 3,
        startMinute: 1020, // 17:00 - 19:00 (crosses into night tariff!)
        durationHours: 2,
        status: "CONFIRMED",
        paymentStatus: "PAID",
    });

    // 2) Upcoming 23:00-24:00 midnight closing slot (Ikut Venue: Refundable H-24j)
    await createCuratedBooking({
        fieldId: demoField1.id,
        basePrice: 100000,
        rules: demoFieldFutsalRules,
        daysOffset: 4,
        startMinute: 1380, // 23:00 - 24:00
        durationHours: 1,
        status: "CONFIRMED",
        paymentStatus: "PAID",
        isRefundableSnapshot: true,
        refundDeadlineHoursSnapshot: 24,
    });

    // 2b) Upcoming CONFIRMED on Non-Refundable Field (demoField3) -> cancel disabled, reschedule allowed
    await createCuratedBooking({
        fieldId: demoField3.id,
        basePrice: 80000,
        rules: [],
        daysOffset: 5,
        startMinute: 1140, // 19:00 - 20:00
        durationHours: 1,
        status: "CONFIRMED",
        paymentStatus: "PAID",
        isRefundableSnapshot: false,
        refundDeadlineHoursSnapshot: null,
    });

    // 2c) Upcoming CONFIRMED on H-48j Field (demoField2) within refund window (H+6)
    await createCuratedBooking({
        fieldId: demoField2.id,
        basePrice: 250000,
        rules: [],
        daysOffset: 6,
        startMinute: 900, // 15:00 - 17:00
        durationHours: 2,
        status: "CONFIRMED",
        paymentStatus: "PAID",
        isRefundableSnapshot: true,
        refundDeadlineHoursSnapshot: 48,
    });

    // 2d) Upcoming CONFIRMED on H-48j Field (demoField2) past refund deadline (H+1 < 48j)
    await createCuratedBooking({
        fieldId: demoField2.id,
        basePrice: 250000,
        rules: [],
        daysOffset: 2,
        startMinute: 540, // 09:00 - 10:00 (< 48 jam dari sekarang)
        durationHours: 1,
        status: "CONFIRMED",
        paymentStatus: "PAID",
        isRefundableSnapshot: true,
        refundDeadlineHoursSnapshot: 48,
    });

    // 3) Upcoming CONFIRMED with PENDING RescheduleRequest
    const bPendingReschedule = await createCuratedBooking({
        fieldId: demoField1.id,
        basePrice: 100000,
        rules: demoFieldFutsalRules,
        daysOffset: 6,
        startMinute: 1140, // 19:00 - 20:00
        durationHours: 1,
        status: "CONFIRMED",
        paymentStatus: "PAID",
    });
    const pendNewDate = wibDateOnly(8);
    const pendPricing = computeBookingPricing(
        100000,
        demoFieldFutsalRules,
        pendNewDate.getUTCDay(),
        600,
        1
    );
    await prisma.rescheduleRequest.create({
        data: {
            bookingId: bPendingReschedule.id,
            requestedById: demoUser.id,
            oldBookingDate: bPendingReschedule.bookingDate,
            oldStartTime: bPendingReschedule.startTime,
            oldEndTime: bPendingReschedule.endTime,
            oldStartMinute: 1140,
            oldEndMinute: 1200,
            newBookingDate: pendNewDate,
            newStartTime: minutesToPrismaTime(600),
            newEndTime: minutesToPrismaTime(660),
            newStartMinute: 600,
            newEndMinute: 660,
            newTotalPrice: pendPricing.totalPrice,
            newPriceBreakdown:
                pendPricing.breakdown as unknown as Prisma.InputJsonValue,
            reason: "Beberapa pemain tim hanya bisa hadir pagi hari.",
            status: "PENDING",
        },
    });
    totalReschedules++;

    // 4) Upcoming CONFIRMED with APPROVED RescheduleRequest (rescheduleCount = 1, Non-Refundable field)
    const bApprovedReschedule = await createCuratedBooking({
        fieldId: demoField3.id,
        basePrice: 80000,
        rules: [],
        daysOffset: 9,
        startMinute: 960, // 16:00 - 18:00
        durationHours: 2,
        status: "CONFIRMED",
        paymentStatus: "PAID",
        rescheduleCount: 1,
        lastRescheduledAt: new Date(Date.now() - 12 * 60 * 60 * 1000),
        isRefundableSnapshot: false,
        refundDeadlineHoursSnapshot: null,
    });
    await prisma.rescheduleRequest.create({
        data: {
            bookingId: bApprovedReschedule.id,
            requestedById: demoUser.id,
            reviewedById: demoRenter.id,
            oldBookingDate: wibDateOnly(8),
            oldStartTime: minutesToPrismaTime(1080),
            oldEndTime: minutesToPrismaTime(1200),
            oldStartMinute: 1080,
            oldEndMinute: 1200,
            newBookingDate: wibDateOnly(9),
            newStartTime: minutesToPrismaTime(960),
            newEndTime: minutesToPrismaTime(1080),
            newStartMinute: 960,
            newEndMinute: 1080,
            newTotalPrice: 160000,
            reason: "Bentrok jadwal latihan kantor.",
            status: "APPROVED",
            reviewedAt: new Date(Date.now() - 12 * 60 * 60 * 1000),
        },
    });
    totalReschedules++;

    // 5) Upcoming CONFIRMED with REJECTED RescheduleRequest (can still submit again)
    const bRejectedReschedule = await createCuratedBooking({
        fieldId: demoField1.id,
        basePrice: 100000,
        rules: demoFieldFutsalRules,
        daysOffset: 10,
        startMinute: 1200, // 20:00 - 21:00
        durationHours: 1,
        status: "CONFIRMED",
        paymentStatus: "PAID",
    });
    await prisma.rescheduleRequest.create({
        data: {
            bookingId: bRejectedReschedule.id,
            requestedById: demoUser.id,
            reviewedById: demoRenter.id,
            oldBookingDate: wibDateOnly(10),
            oldStartTime: minutesToPrismaTime(1200),
            oldEndTime: minutesToPrismaTime(1260),
            oldStartMinute: 1200,
            oldEndMinute: 1260,
            newBookingDate: wibDateOnly(2),
            newStartTime: minutesToPrismaTime(540),
            newEndTime: minutesToPrismaTime(600),
            newStartMinute: 540,
            newEndMinute: 600,
            newTotalPrice: 100000,
            reason: "Ingin pindah ke pagi lusa.",
            rejectionReason:
                "Slot pagi tersebut berbenturan dengan jadwal pemeliharaan rumput sintetis.",
            status: "REJECTED",
            reviewedAt: new Date(Date.now() - 6 * 60 * 60 * 1000),
        },
    });
    totalReschedules++;

    // 6) Active PENDING booking (created 8 mins ago)
    await createCuratedBooking({
        fieldId: demoField3.id,
        basePrice: 80000,
        rules: [],
        daysOffset: 4,
        startMinute: 600,
        durationHours: 1,
        status: "PENDING",
        paymentStatus: "PENDING",
        createdMinutesAgo: 8,
    });

    // 7) Cancelled by USER with PENDING refund (bank details ready for Admin)
    await createCuratedBooking({
        fieldId: demoField1.id,
        basePrice: 100000,
        rules: demoFieldFutsalRules,
        daysOffset: 11,
        startMinute: 1140,
        durationHours: 2,
        status: "CANCELLED",
        paymentStatus: "PAID",
        cancelledAt: new Date(Date.now() - 4 * 60 * 60 * 1000),
        cancelledById: demoUser.id,
        cancelledByRole: "USER",
        cancellationReason: "Agenda tim dialihkan ke luar kota.",
        refund: {
            status: "PENDING",
            bankName: "BCA",
            accountNumber: "8290441122",
            accountHolderName: "Andi Pratama",
        },
    });

    // 8) Cancelled by RENTER with PENDING refund (awaiting Guest bank details!)
    await createCuratedBooking({
        fieldId: demoField2.id,
        basePrice: 250000,
        rules: [],
        daysOffset: 1,
        startMinute: 960, // 16:00
        durationHours: 2,
        status: "CANCELLED",
        paymentStatus: "PAID",
        cancelledAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
        cancelledById: demoRenter.id,
        cancelledByRole: "RENTER",
        cancellationReason:
            "Lapangan outdoor harus dilakukan perbaikan drainase darurat besok.",
        isRefundableSnapshot: true,
        refundDeadlineHoursSnapshot: 48,
        refund: {
            status: "PENDING",
        },
    });

    // 8b) Cancelled by RENTER on Non-Refundable field (demoField3) -> still gets 100% refund!
    await createCuratedBooking({
        fieldId: demoField3.id,
        basePrice: 80000,
        rules: [],
        daysOffset: 3,
        startMinute: 1200, // 20:00
        durationHours: 1,
        status: "CANCELLED",
        paymentStatus: "PAID",
        cancelledAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
        cancelledById: demoRenter.id,
        cancelledByRole: "RENTER",
        cancellationReason:
            "AC ruangan badminton mengalami gangguan teknis sehingga sesi dibatalkan oleh pengelola.",
        isRefundableSnapshot: false,
        refundDeadlineHoursSnapshot: null,
        refund: {
            status: "PENDING",
            bankName: "DANA",
            accountNumber: "081234567890",
            accountHolderName: "Andi Pratama",
        },
    });

    // 9) Cancelled by RENTER with PROCESSED refund
    await createCuratedBooking({
        fieldId: demoField2.id,
        basePrice: 250000,
        rules: [],
        daysOffset: -5,
        startMinute: 900,
        durationHours: 1,
        status: "CANCELLED",
        paymentStatus: "PAID",
        cancelledAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
        cancelledById: demoRenter.id,
        cancelledByRole: "RENTER",
        cancellationReason: "Hujan badai disertai petir di kawasan Panakkukang.",
        refund: {
            status: "PROCESSED",
            bankName: "GoPay",
            accountNumber: "081234567890",
            accountHolderName: "Andi Pratama",
            refundReference: "TRF-BCA-20261124-8821",
            adminNote: "Dana dikembalikan 100% via transfer bank.",
            processedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        },
    });

    // 10) Past COMPLETED (checked-in + reviewed) & COMPLETED (unreviewed) & NO_SHOW
    await createCuratedBooking({
        fieldId: demoField1.id,
        basePrice: 100000,
        rules: demoFieldFutsalRules,
        daysOffset: -3,
        startMinute: 1140,
        durationHours: 2,
        status: "COMPLETED",
        paymentStatus: "PAID",
        checkedIn: true,
        review: {
            rating: 5,
            comment:
                "Rumput sintetis nyaman dan proses check-in QR super cepat!",
        },
    });

    await createCuratedBooking({
        fieldId: demoField3.id,
        basePrice: 80000,
        rules: [],
        daysOffset: -2,
        startMinute: 1080,
        durationHours: 1,
        status: "COMPLETED",
        paymentStatus: "PAID",
        checkedIn: true,
    });

    await createCuratedBooking({
        fieldId: demoField1.id,
        basePrice: 100000,
        rules: demoFieldFutsalRules,
        daysOffset: -4,
        startMinute: 600,
        durationHours: 1,
        status: "NO_SHOW",
        paymentStatus: "PAID",
        checkedIn: false,
    });

    // Helper: 3-year realistic booking generator using batch createMany
    const sampleThreeYearDayOffset = (): number => {
        const roll = Math.random();
        if (roll < 0.35) {
            // Last 90 days + up to +15 days future (dense recent & current month)
            return randomInt(-90, 15);
        }
        if (roll < 0.7) {
            // Months 4-12 (dense 12m chart)
            return randomInt(-365, -91);
        }
        // Years 2-3 (full 3-year historical depth: -1095..-366)
        return randomInt(-1095, -366);
    };

    const generateFieldBookingsBatch = async (params: {
        fieldId: string;
        renterId: string;
        pricePerHour: number;
        pricingRules: PricingRuleDef[];
        openDays: number[];
        effOpenMin: number;
        effCloseMin: number;
        effRefundable: boolean;
        effRefundDeadlineHours: number | null;
        count: number;
        customerPool: typeof customers;
        forcedDayOffsets?: number[];
    }) => {
        const bookingsBatch: Prisma.BookingCreateManyInput[] = [];
        const paymentsBatch: Prisma.PaymentCreateManyInput[] = [];
        const refundsBatch: Prisma.BookingRefundCreateManyInput[] = [];
        const reschedulesBatch: Prisma.RescheduleRequestCreateManyInput[] = [];
        const reviewsBatch: Prisma.ReviewCreateManyInput[] = [];

        const dayOffsetsList: number[] = [...(params.forcedDayOffsets ?? [])];
        while (dayOffsetsList.length < params.count) {
            dayOffsetsList.push(sampleThreeYearDayOffset());
        }

        for (const daysOffset of dayOffsetsList) {
            const customer = pickRandom(params.customerPool);
            if (!customer) continue;

            const bookingDate = wibDateOnly(daysOffset);
            const dayOfWeek = bookingDate.getUTCDay();
            if (!params.openDays.includes(dayOfWeek)) continue;

            // Try up to 4 times to pick a free realistic slot on this date
            let startH = 0;
            let duration = 1;
            let foundFree = false;
            for (let attempt = 0; attempt < 4; attempt++) {
                const slot = getRealisticTimeSlot(
                    params.effOpenMin,
                    params.effCloseMin
                );
                const sMin = slot.startH * 60;
                const eMin = sMin + slot.duration * 60;
                if (
                    eMin <= params.effCloseMin &&
                    isSlotFree(params.fieldId, bookingDate, sMin, slot.duration)
                ) {
                    startH = slot.startH;
                    duration = slot.duration;
                    foundFree = true;
                    break;
                }
            }
            if (!foundFree) continue;

            const startMinute = startH * 60;
            const endMinute = startMinute + duration * 60;

            const { totalPrice, breakdown } = computeBookingPricing(
                params.pricePerHour,
                params.pricingRules,
                dayOfWeek,
                startMinute,
                duration
            );

            const advanceDays = randomInt(1, 7);
            const bookingCreatedAt = new Date(
                bookingDate.getTime() - advanceDays * 24 * 60 * 60 * 1000
            );

            const bookingId = randomUUID();
            let bStatus: BookingStatus = "PENDING";
            let pStatus: PaymentStatus = "PENDING";
            let checkedInAt: Date | null = null;
            let cancelledAt: Date | null = null;
            let cancelledById: string | null = null;
            let cancelledByRole: UserRole | null = null;
            let cancellationReason: string | null = null;
            let rescheduleCount = 0;
            let lastRescheduledAt: Date | null = null;

            const isPast = daysOffset < 0;

            if (isPast) {
                const r = Math.random();
                if (r < 0.74) {
                    bStatus = "COMPLETED";
                    pStatus = "PAID";
                    checkedInAt = new Date(
                        combineWibTimestamp(bookingDate, startMinute).getTime() -
                            randomInt(2, 14) * 60 * 1000
                    );
                    if (Math.random() < 0.08) {
                        rescheduleCount = 1;
                        lastRescheduledAt = new Date(
                            bookingDate.getTime() - 2 * 24 * 60 * 60 * 1000
                        );
                        const prevDate = wibDateOnly(daysOffset - 1);
                        reschedulesBatch.push({
                            id: randomUUID(),
                            bookingId,
                            requestedById: customer.id,
                            reviewedById: params.renterId,
                            oldBookingDate: prevDate,
                            oldStartTime: minutesToPrismaTime(startMinute),
                            oldEndTime: minutesToPrismaTime(endMinute),
                            oldStartMinute: startMinute,
                            oldEndMinute: endMinute,
                            newBookingDate: bookingDate,
                            newStartTime: minutesToPrismaTime(startMinute),
                            newEndTime: minutesToPrismaTime(endMinute),
                            newStartMinute: startMinute,
                            newEndMinute: endMinute,
                            newTotalPrice: totalPrice,
                            reason: pickRandom(rescheduleReasons),
                            status: "APPROVED",
                            reviewedAt: lastRescheduledAt,
                            createdAt: new Date(
                                lastRescheduledAt.getTime() - 4 * 60 * 60 * 1000
                            ),
                            updatedAt: lastRescheduledAt,
                        });
                        totalReschedules++;
                    }
                } else if (r < 0.81) {
                    bStatus = "NO_SHOW";
                    pStatus = "PAID";
                } else if (r < 0.91) {
                    bStatus = "CANCELLED";
                    pStatus = "PAID";
                    const byRenter = !params.effRefundable
                        ? true
                        : Math.random() < 0.35;
                    cancelledByRole = byRenter ? "RENTER" : "USER";
                    cancelledById = byRenter ? params.renterId : customer.id;
                    const leadHoursForCancel = Math.max(
                        48,
                        (params.effRefundDeadlineHours ?? 24) + 6
                    );
                    cancelledAt = new Date(
                        combineWibTimestamp(bookingDate, startMinute).getTime() -
                            leadHoursForCancel * 60 * 60 * 1000
                    );
                    cancellationReason = byRenter
                        ? pickRandom(renterCancelReasons)
                        : pickRandom(userCancelReasons);
                    const bank = pickRandom(bankOptions);
                    const isProcessed = Math.random() < 0.9;
                    refundsBatch.push({
                        id: randomUUID(),
                        bookingId,
                        amount: totalPrice,
                        status: isProcessed ? "PROCESSED" : "PENDING",
                        bankName: bank.bank,
                        accountNumber: `${bank.prefix}${randomInt(100000, 999999)}`,
                        accountHolderName: customer.fullName,
                        refundReference:
                            isProcessed && adminUser
                                ? `TRF-${bank.bank.toUpperCase()}-${randomInt(100000, 999999)}`
                                : null,
                        adminNote:
                            isProcessed && adminUser
                                ? "Pengembalian dana selesai diproses."
                                : null,
                        processedById:
                            isProcessed && adminUser ? adminUser.id : null,
                        processedAt:
                            isProcessed && adminUser
                                ? new Date(
                                      cancelledAt.getTime() + 24 * 60 * 60 * 1000
                                  )
                                : null,
                        createdAt: cancelledAt,
                        updatedAt: cancelledAt,
                    });
                    totalRefunds++;
                } else if (r < 0.96) {
                    bStatus = "CANCELLED";
                    pStatus = "EXPIRED";
                    cancelledAt = new Date(
                        bookingCreatedAt.getTime() + 30 * 60 * 1000
                    );
                } else {
                    bStatus = "CANCELLED";
                    pStatus = "FAILED";
                    cancelledAt = new Date(
                        bookingCreatedAt.getTime() + 10 * 60 * 1000
                    );
                }
            } else {
                const r = Math.random();
                if (r < 0.76) {
                    bStatus = "CONFIRMED";
                    pStatus = "PAID";
                    if (daysOffset === 0 && Math.random() < 0.45) {
                        checkedInAt = new Date(Date.now() - 10 * 60 * 1000);
                    }
                    if (daysOffset >= 2 && Math.random() < 0.08) {
                        const resRoll = Math.random();
                        const targetDate = wibDateOnly(daysOffset + 1);
                        const targetPricing = computeBookingPricing(
                            params.pricePerHour,
                            params.pricingRules,
                            targetDate.getUTCDay(),
                            params.effOpenMin,
                            duration
                        );
                        const resStatus: RescheduleStatus =
                            resRoll < 0.45
                                ? "PENDING"
                                : resRoll < 0.75
                                  ? "REJECTED"
                                  : "CANCELLED";
                        reschedulesBatch.push({
                            id: randomUUID(),
                            bookingId,
                            requestedById: customer.id,
                            reviewedById:
                                resStatus === "REJECTED"
                                    ? params.renterId
                                    : null,
                            oldBookingDate: bookingDate,
                            oldStartTime: minutesToPrismaTime(startMinute),
                            oldEndTime: minutesToPrismaTime(endMinute),
                            oldStartMinute: startMinute,
                            oldEndMinute: endMinute,
                            newBookingDate: targetDate,
                            newStartTime: minutesToPrismaTime(
                                params.effOpenMin
                            ),
                            newEndTime: minutesToPrismaTime(
                                params.effOpenMin + duration * 60
                            ),
                            newStartMinute: params.effOpenMin,
                            newEndMinute: params.effOpenMin + duration * 60,
                            newTotalPrice: targetPricing.totalPrice,
                            reason: pickRandom(rescheduleReasons),
                            rejectionReason:
                                resStatus === "REJECTED"
                                    ? pickRandom(rescheduleRejectReasons)
                                    : null,
                            status: resStatus,
                            reviewedAt:
                                resStatus === "REJECTED" ? new Date() : null,
                            createdAt: bookingCreatedAt,
                            updatedAt: bookingCreatedAt,
                        });
                        totalReschedules++;
                    }
                } else if (r < 0.9) {
                    bStatus = "PENDING";
                    pStatus = "PENDING";
                } else {
                    bStatus = "CANCELLED";
                    pStatus = "PAID";
                    const byRenter = !params.effRefundable
                        ? true
                        : Math.random() < 0.3;
                    cancelledByRole = byRenter ? "RENTER" : "USER";
                    cancelledById = byRenter ? params.renterId : customer.id;
                    cancelledAt = new Date(
                        Date.now() - randomInt(1, 18) * 60 * 60 * 1000
                    );
                    cancellationReason = byRenter
                        ? pickRandom(renterCancelReasons)
                        : pickRandom(userCancelReasons);
                    const bank = pickRandom(bankOptions);
                    const skipBank = byRenter && Math.random() < 0.5;
                    refundsBatch.push({
                        id: randomUUID(),
                        bookingId,
                        amount: totalPrice,
                        status: "PENDING",
                        bankName: skipBank ? null : bank.bank,
                        accountNumber: skipBank
                            ? null
                            : `${bank.prefix}${randomInt(100000, 999999)}`,
                        accountHolderName: skipBank ? null : customer.fullName,
                        createdAt: cancelledAt,
                        updatedAt: cancelledAt,
                    });
                    totalRefunds++;
                }
            }

            if (bStatus !== "CANCELLED") {
                markSlotReserved(params.fieldId, bookingDate, startMinute, duration);
            }

            const effectiveCreatedAt =
                bStatus === "PENDING" && !isPast
                    ? new Date(Date.now() - randomInt(2, 20) * 60 * 1000)
                    : bookingCreatedAt;

            bookingsBatch.push({
                id: bookingId,
                userId: customer.id,
                fieldId: params.fieldId,
                bookingDate,
                startTime: minutesToPrismaTime(startMinute),
                endTime: minutesToPrismaTime(endMinute),
                startMinute,
                endMinute,
                totalPrice,
                priceBreakdown: breakdown as unknown as Prisma.InputJsonValue,
                status: bStatus,
                checkedInAt,
                rescheduleCount,
                lastRescheduledAt,
                cancelledAt,
                cancelledById,
                cancelledByRole,
                cancellationReason,
                isRefundableSnapshot: params.effRefundable,
                refundDeadlineHoursSnapshot: params.effRefundDeadlineHours,
                createdAt: effectiveCreatedAt,
            });

            paymentsBatch.push({
                id: randomUUID(),
                bookingId,
                amount: totalPrice,
                status: pStatus,
                createdAt: effectiveCreatedAt,
                updatedAt:
                    pStatus === "PAID"
                        ? new Date(effectiveCreatedAt.getTime() + 5 * 60 * 1000)
                        : effectiveCreatedAt,
            });

            if (bStatus === "COMPLETED" && Math.random() < 0.45) {
                const tmpl = pickRandom(idReviewTemplates);
                const reviewCreatedAt = new Date(
                    bookingDate.getTime() +
                        (startH + duration + randomInt(1, 24)) * 60 * 60 * 1000
                );
                reviewsBatch.push({
                    id: randomUUID(),
                    userId: customer.id,
                    fieldId: params.fieldId,
                    bookingId,
                    rating: tmpl.rating,
                    comment: tmpl.text,
                    createdAt: reviewCreatedAt,
                });
            }
        }

        const CHUNK = 1000;
        for (let i = 0; i < bookingsBatch.length; i += CHUNK) {
            await prisma.booking.createMany({
                data: bookingsBatch.slice(i, i + CHUNK),
            });
        }
        for (let i = 0; i < paymentsBatch.length; i += CHUNK) {
            await prisma.payment.createMany({
                data: paymentsBatch.slice(i, i + CHUNK),
            });
        }
        for (let i = 0; i < refundsBatch.length; i += CHUNK) {
            await prisma.bookingRefund.createMany({
                data: refundsBatch.slice(i, i + CHUNK),
            });
        }
        for (let i = 0; i < reschedulesBatch.length; i += CHUNK) {
            await prisma.rescheduleRequest.createMany({
                data: reschedulesBatch.slice(i, i + CHUNK),
            });
        }
        for (let i = 0; i < reviewsBatch.length; i += CHUNK) {
            await prisma.review.createMany({
                data: reviewsBatch.slice(i, i + CHUNK),
            });
        }
        totalBookings += bookingsBatch.length;
    };

    // Populate 3-year realistic history + daily recent activity for demoRenter fields
    const guaranteedLast30Days = [
        0, 0, 0,
        ...Array.from({ length: 30 }, (_, idx) => -(idx + 1)),
    ];
    await generateFieldBookingsBatch({
        fieldId: demoField1.id,
        renterId: demoRenter.id,
        pricePerHour: 100000,
        pricingRules: demoFieldFutsalRules,
        openDays: [0, 1, 2, 3, 4, 5, 6],
        effOpenMin: 420,
        effCloseMin: 1440,
        effRefundable: true,
        effRefundDeadlineHours: 24,
        count: SETTINGS.demoFieldBookings,
        customerPool: bulkCustomerPool,
        forcedDayOffsets: guaranteedLast30Days,
    });
    await generateFieldBookingsBatch({
        fieldId: demoField2.id,
        renterId: demoRenter.id,
        pricePerHour: 250000,
        pricingRules: [],
        openDays: [0, 1, 2, 3, 4, 5, 6],
        effOpenMin: 420,
        effCloseMin: 1080,
        effRefundable: true,
        effRefundDeadlineHours: 48,
        count: SETTINGS.demoFieldBookings,
        customerPool: bulkCustomerPool,
        forcedDayOffsets: guaranteedLast30Days,
    });
    await generateFieldBookingsBatch({
        fieldId: demoField3.id,
        renterId: demoRenter.id,
        pricePerHour: 80000,
        pricingRules: [],
        openDays: [0, 1, 2, 3, 4, 5, 6],
        effOpenMin: 360,
        effCloseMin: 1440,
        effRefundable: false,
        effRefundDeadlineHours: null,
        count: SETTINGS.demoFieldBookings,
        customerPool: bulkCustomerPool,
        forcedDayOffsets: guaranteedLast30Days,
    });

    // 4B. PROCESS BULK RENTERS (INDONESIAN IDENTITIES)
    console.log(
        `🏢 Memproses ${SETTINGS.renters} Mitra Pengelola (Parallel Batches)...`
    );

    const rentersToCreate = Array.from({ length: SETTINGS.renters }).map(
        (_, i) => i
    );

    await processInChunks(rentersToCreate, 2, async () => {
        const firstName = pickRandom(idFirstNames);
        const lastName = pickRandom(idLastNames);
        const randId = randomInt(100, 9999);
        const email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}${randId}@renter.fieldmax.id`;
        const companyName = `${pickRandom(idCompanyPrefixes)} ${pickRandom(idCompanyNames)}`;
        const cityObj = pickRandom(cities);
        const district = pickRandom(cityObj.districts);

        const renterDaysAgo = randomInt(400, 1150);
        const renterCreatedAt = new Date(
            Date.now() - renterDaysAgo * 24 * 60 * 60 * 1000
        );

        const renter = await prisma.user.create({
            data: {
                email,
                fullName: `${firstName} ${lastName}`,
                phoneNumber: `08${pickRandom(["11", "12", "13", "52", "53"])}${randomInt(10000000, 99999999)}`,
                password: hashedPassword,
                role: "RENTER",
                isVerified: true,
                createdAt: renterCreatedAt,
                profile: {
                    create: {
                        companyName,
                        companyDescription: `Pengelola fasilitas olahraga resmi dan modern di ${cityObj.name}. Berkomitmen menyediakan sarana olahraga berkualitas tinggi.`,
                        companyWebsite: `https://${companyName.toLowerCase().replace(/[^a-z0-9]/g, "")}.co.id`,
                        address: `${pickRandom(idStreetNames)} No. ${randomInt(1, 150)}, ${district}, ${cityObj.name}`,
                    },
                },
            },
        });

        const numVenues = randomInt(
            SETTINGS.venuesPerRenter.min,
            SETTINGS.venuesPerRenter.max
        );

        for (let j = 0; j < numVenues; j++) {
            totalVenues++;
            const vPrefix = pickRandom([
                "GOR",
                "Arena",
                "Sport Center",
                "Futsal Zone",
                "Klub Olahraga",
            ]);
            const cleanCompany = companyName.replace(
                /^(PT|CV|GOR|Klub)\s+/,
                ""
            );
            const venueName = `${vPrefix} ${cleanCompany} ${district}`;
            const venueCreatedAt = new Date(
                renterCreatedAt.getTime() +
                    randomInt(2, 20) * 24 * 60 * 60 * 1000
            );

            const statusRoll = Math.random();
            let status: "APPROVED" | "DRAFT" | "PENDING" | "REJECTED" =
                "APPROVED";
            if (statusRoll < 0.05) status = "DRAFT";
            else if (statusRoll < 0.1) status = "PENDING";
            else if (statusRoll < 0.15) status = "REJECTED";

            const venueOpenMin = pickRandom([420, 480]); // 07:00 or 08:00
            const venueCloseMin = pickRandom([1320, 1380, 1440]); // 22:00, 23:00, or 24:00
            const openDays =
                Math.random() < 0.85
                    ? [0, 1, 2, 3, 4, 5, 6]
                    : [1, 2, 3, 4, 5, 6]; // Some venues closed Sunday

            // Varied Venue Refund Policy: ~75% Refundable (6/12/24/48/72 jam), ~25% Non-Refundable
            const venueIsRefundable = Math.random() < 0.75;
            const venueRefundDeadlineHours = pickRandom([6, 12, 24, 24, 48, 72]);

            const venue = await prisma.venue.create({
                data: {
                    name: venueName,
                    address: `${pickRandom(idStreetNames)} No. ${randomInt(1, 190)}`,
                    city: cityObj.name,
                    district,
                    province: cityObj.province,
                    postalCode: `${randomInt(10000, 99999)}`,
                    description: `Pusat fasilitas olahraga terpadu di kawasan ${district}, ${cityObj.name}. Menyediakan lapangan berkualitas standar turnamen dengan pencahayaan malam yang terang, fasilitas parkir luas, ruang ganti bersih, dan kantin.`,
                    renterId: renter.id,
                    status,
                    isRefundable: venueIsRefundable,
                    refundDeadlineHours: venueRefundDeadlineHours,
                    createdAt: venueCreatedAt,
                    rejectionReason:
                        status === "REJECTED"
                            ? "Foto fasilitas kurang jelas dan jam operasional belum lengkap."
                            : null,
                    schedules: {
                        create: openDays.map((day) => ({
                            dayOfWeek: day,
                            openMinute: venueOpenMin,
                            closeMinute: venueCloseMin,
                            openTime: minutesToPrismaTime(venueOpenMin),
                            closeTime: minutesToPrismaTime(venueCloseMin),
                        })),
                    },
                    photos: {
                        create: getVenuePhotos(randomInt(3, 4)),
                    },
                },
            });

            if (status !== "APPROVED") continue;

            const numFields = randomInt(
                SETTINGS.fieldsPerVenue.min,
                SETTINGS.fieldsPerVenue.max
            );

            for (let k = 0; k < numFields; k++) {
                totalFields++;
                const sport = pickRandom(allSportTypes);
                const fieldName = `Lapangan ${sport.name} ${k + 1}`;
                const pricePerHour = randomInt(5, 20) * 10000;
                const fieldCreatedAt = new Date(
                    venueCreatedAt.getTime() +
                        randomInt(1, 10) * 24 * 60 * 60 * 1000
                );

                // ~25% fields have a FieldSchedule override (e.g., outdoor closes at 18:00 or opens 06:00)
                const hasFieldOverride = Math.random() < 0.25;
                const effOpenMin = hasFieldOverride
                    ? pickRandom([360, 420])
                    : venueOpenMin;
                const effCloseMin = hasFieldOverride
                    ? pickRandom([1080, 1440])
                    : venueCloseMin;

                // ~60% fields have dynamic pricing rules
                const pricingRules: PricingRuleDef[] = [];
                if (Math.random() < 0.6) {
                    if (effCloseMin >= 1140) {
                        pricingRules.push({
                            name: "Weekday Jam Malam",
                            daysOfWeek: [1, 2, 3, 4, 5],
                            startMinute: 1080,
                            endMinute: effCloseMin,
                            pricePerHour: pricePerHour + 30000,
                            priority: 1,
                            isActive: true,
                        });
                    }
                    pricingRules.push({
                        name: "Tarif Weekend",
                        daysOfWeek: [0, 6],
                        startMinute: effOpenMin,
                        endMinute: Math.min(1080, effCloseMin),
                        pricePerHour: pricePerHour + 20000,
                        priority: 1,
                        isActive: true,
                    });
                    if (effCloseMin >= 1140) {
                        pricingRules.push({
                            name: "Weekend Prime Time",
                            daysOfWeek: [0, 6],
                            startMinute: 1080,
                            endMinute: effCloseMin,
                            pricePerHour: pricePerHour + 60000,
                            priority: 2,
                            isActive: true,
                        });
                    }
                }

                // Varied Field Refund Policy Override:
                // ~65% inherit Venue (null/null), ~20% custom Refundable, ~15% custom Non-Refundable
                const refundOverrideRoll = Math.random();
                let fieldIsRefundable: boolean | null = null;
                let fieldRefundDeadlineHours: number | null = null;
                if (refundOverrideRoll >= 0.65 && refundOverrideRoll < 0.85) {
                    fieldIsRefundable = true;
                    const altHours = [6, 12, 24, 48, 72].filter(
                        (h) => h !== venueRefundDeadlineHours
                    );
                    fieldRefundDeadlineHours = pickRandom(
                        altHours.length > 0 ? altHours : [24]
                    );
                } else if (refundOverrideRoll >= 0.85) {
                    fieldIsRefundable = false;
                    fieldRefundDeadlineHours = null;
                }

                const effRefundable =
                    fieldIsRefundable === null
                        ? venueIsRefundable
                        : fieldIsRefundable;
                const effRefundDeadlineHours = effRefundable
                    ? (fieldRefundDeadlineHours ?? venueRefundDeadlineHours)
                    : null;

                const field = await prisma.field.create({
                    data: {
                        venueId: venue.id,
                        name: fieldName,
                        description: `Lapangan ${sport.name} dengan lantai dan pencahayaan standar kompetisi, cocok untuk latihan rutin dan pertandingan persahabatan.`,
                        pricePerHour,
                        sportTypeId: sport.id,
                        status: "APPROVED",
                        isClosed: Math.random() < 0.02,
                        isRefundable: fieldIsRefundable,
                        refundDeadlineHours: fieldRefundDeadlineHours,
                        createdAt: fieldCreatedAt,
                        photos: {
                            create: getFieldPhotosForSport(
                                sport.name,
                                randomInt(2, 4)
                            ),
                        },
                        ...(hasFieldOverride
                            ? {
                                  schedules: {
                                      create: openDays.map((day) => ({
                                          dayOfWeek: day,
                                          openMinute: effOpenMin,
                                          closeMinute: effCloseMin,
                                          openTime:
                                              minutesToPrismaTime(effOpenMin),
                                          closeTime:
                                              minutesToPrismaTime(effCloseMin),
                                      })),
                                  },
                              }
                            : {}),
                        ...(pricingRules.length > 0
                            ? { pricingRules: { create: pricingRules } }
                            : {}),
                    },
                });

                // ~30% fields get an upcoming FieldBlock on day +18..+28 (kept separated from random future bookings <= +16)
                if (Math.random() < 0.3) {
                    const blockOffset = randomInt(18, 28);
                    const fullDay = Math.random() < 0.4;
                    const blkStart = fullDay ? 0 : effOpenMin;
                    const blkEnd = fullDay
                        ? 1440
                        : Math.min(effOpenMin + 180, effCloseMin);
                    const reason = pickRandom<BlockReason>([
                        "MAINTENANCE",
                        "HOLIDAY",
                        "TOURNAMENT",
                        "WALK_IN",
                    ]);
                    const noteMap: Record<BlockReason, string> = {
                        MAINTENANCE:
                            "Pembersihan menyeluruh & pengecekan lampu lapangan.",
                        HOLIDAY: "Libur operasional khusus pengelola.",
                        TOURNAMENT: "Dipakai untuk turnamen antar komunitas.",
                        WALK_IN: "Reservasi offline oleh pelanggan tetap.",
                        OTHER: "Kegiatan internal venue.",
                    };

                    await prisma.fieldBlock.create({
                        data: {
                            fieldId: field.id,
                            blockDate: wibDateOnly(blockOffset),
                            startMinute: blkStart,
                            endMinute: blkEnd,
                            isFullDay: fullDay,
                            reason,
                            note: noteMap[reason],
                            createdById: renter.id,
                        },
                    });
                    totalBlocks++;
                }

                // Generate Bookings across the last 3 full years
                const numBookings = randomInt(
                    SETTINGS.bookingsPerField.min,
                    SETTINGS.bookingsPerField.max
                );

                await generateFieldBookingsBatch({
                    fieldId: field.id,
                    renterId: renter.id,
                    pricePerHour,
                    pricingRules,
                    openDays,
                    effOpenMin,
                    effCloseMin,
                    effRefundable,
                    effRefundDeadlineHours,
                    count: numBookings,
                    customerPool: bulkCustomerPool,
                });
            }
        }
    });

    // 5. GENERATE REPORTS (INCLUDING IN_PROGRESS)
    console.log(
        `\n📄 Membuat ${SETTINGS.reports} Laporan Masalah (Bahasa Indonesia)...`
    );

    const reportCategories: ReportCategory[] = [
        "SCAM",
        "TECHNICAL",
        "PAYMENT",
        "OTHER",
    ];

    const reportTemplates: Record<
        ReportCategory,
        { subject: string; description: string }[]
    > = {
        SCAM: [
            {
                subject: "Pengelola meminta biaya tambahan lampu malam",
                description:
                    "Saat tiba di lokasi, penjaga lapangan meminta tambahan biaya Rp 50.000 untuk lampu malam, padahal di FieldMax sudah bayar lunas.",
            },
            {
                subject: "Alamat venue fiktif atau tidak ditemukan",
                description:
                    "Saya mendatangi lokasi sesuai alamat tetapi tidak ada lapangan olahraga, hanya lahan ruko kosong.",
            },
            {
                subject: "Penolakan pembatalan jadwal sepihak",
                description:
                    "Pihak venue menolak membatalkan reservasi meskipun saya membatalkan sesuai batas waktu yang diperbolehkan.",
            },
            {
                subject: "Foto lapangan tidak sesuai kenyataan",
                description:
                    "Foto di aplikasi terlihat baru, tapi saat datang rumput sintetisnya sudah banyak yang botak dan licin.",
            },
        ],
        TECHNICAL: [
            {
                subject: "Aplikasi lambat saat konfirmasi pembayaran",
                description:
                    "Halaman checkout sempat loading lama beberapa detik setelah QRIS selesai dibayar melalui m-banking.",
            },
            {
                subject: "Jadwal booking tidak langsung terupdate",
                description:
                    "Setelah pembayaran berhasil, status di tiket masih pending beberapa saat sebelum berubah confirmed.",
            },
            {
                subject: "Pencarian lapangan di kota saya tidak muncul",
                description:
                    "Saya mencari kata kunci 'Futsal' di filter kota Makassar namun hasil pencarian sempat kosong.",
            },
            {
                subject: "Gagal memuat ulang halaman detail lapangan",
                description:
                    "Halaman detail lapangan sempat menampilkan error saat koneksi internet saya sedikit tidak stabil.",
            },
        ],
        PAYMENT: [
            {
                subject: "Saldo bank terpotong dua kali",
                description:
                    "Saya melihat mutasi rekening terpotong dua kali untuk pesanan reservasi yang sama.",
            },
            {
                subject: "Status pembayaran failed tetapi saldo berkurang",
                description:
                    "Aplikasi sempat menampilkan status gagal saat timeout, namun saldo dompet digital saya sudah terpotong.",
            },
            {
                subject: "Konfirmasi pengembalian dana pembatalan",
                description:
                    "Saya sudah mengajukan pembatalan pesanan 3 hari yang lalu, mohon dibantu konfirmasi status refund.",
            },
            {
                subject: "Metode pembayaran Virtual Account terkendala",
                description:
                    "Nomor Virtual Account yang digenerate sempat tidak dapat dibayar melalui ATM karena nomor tidak ditemukan.",
            },
        ],
        OTHER: [
            {
                subject: "Fasilitas ruang ganti dan toilet kotor",
                description:
                    "Air di toilet pria mati saat sesi sewa malam hari, dan ruang ganti kurang terawat.",
            },
            {
                subject: "Sikap penjaga lapangan kurang ramah",
                description:
                    "Staf lapangan kurang kooperatif saat kami menanyakan kunci loker dan ketersediaan bola sewa.",
            },
            {
                subject: "Saran penambahan filter indoor / outdoor",
                description:
                    "Akan sangat bermanfaat jika ke depannya ada opsi filter untuk lapangan yang memiliki atap tertutup (indoor) dan terbuka.",
            },
            {
                subject: "Titik lokasi peta kurang presisi",
                description:
                    "Titik pin lokasi GPS bergeser sekitar 200 meter dari gerbang masuk utama venue.",
            },
        ],
    };

    const adminReplies = [
        "Terima kasih atas laporannya. Tim operasional FieldMax telah menghubungi pihak pengelola venue untuk menindaklanjuti hal ini.",
        "Laporan Anda telah kami verifikasi dan transaksi telah diselesaikan dengan sukses. Mohon maaf atas kendala yang terjadi.",
        "Kami telah menegur pihak pengelola venue terkait standar pelayanan dan kebersihan fasilitas.",
        "Mohon lampirkan bukti nomor transaksi atau screenshot bukti transfer agar tim keuangan kami dapat memproses pengecekan lebih lanjut.",
        "Kendala teknis ini telah berhasil diselesaikan oleh tim pengembang kami. Terima kasih atas masukan berharga Anda.",
        "Kami memohon maaf atas ketidaknyamanan yang Anda alami. Tiket laporan ini telah ditandai sebagai Selesai.",
    ];

    for (let i = 0; i < SETTINGS.reports; i++) {
        const reporter = pickRandom(customers);
        if (!reporter) continue;

        const category = pickRandom(reportCategories);
        const templates = reportTemplates[category] || reportTemplates.OTHER;
        const template = pickRandom(templates);

        const rRoll = Math.random();
        const status: ReportStatus =
            rRoll < 0.45
                ? "RESOLVED"
                : rRoll < 0.72
                  ? "IN_PROGRESS"
                  : "PENDING";
        const variation = ` [No. Tiket: FMX-${randomInt(1000, 9999)}]`;

        await prisma.report.create({
            data: {
                userId: reporter.id,
                subject: template.subject,
                description: template.description + variation,
                category,
                status,
                replies:
                    status !== "PENDING" && adminUser
                        ? {
                              create: {
                                  senderId: adminUser.id,
                                  message: pickRandom(adminReplies),
                              },
                          }
                        : undefined,
            },
        });
    }

    console.log("\n\n✅ SEEDING SIMULASI SELESAI DENGAN SUKSES!");
    console.log(`   - Total Venue      : ${totalVenues}`);
    console.log(`   - Total Lapangan   : ${totalFields}`);
    console.log(`   - Total Blokir     : ${totalBlocks}`);
    console.log(`   - Total Booking    : ${totalBookings}`);
    console.log(`   - Total Reschedule : ${totalReschedules}`);
    console.log(`   - Total Refund     : ${totalRefunds}`);
    console.log("\n🔑 Akun Demo (password: password):");
    console.log("   - Admin  : admin@example.com");
    console.log("   - Mitra  : renter@example.com");
    console.log("   - User   : user@example.com\n");
}

if (require.main === module) {
    seedSimulation()
        .catch((e) => {
            console.error(e);
            process.exit(1);
        })
        .finally(async () => {
            await prisma.$disconnect();
        });
}
