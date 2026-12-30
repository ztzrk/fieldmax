import nodemailer from "nodemailer";
import { config } from "../config/env";
import { logger } from "../utils/logger";

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: config.SMTP_USER,
        pass: config.SMTP_PASS,
    },
});

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export const sendVerificationEmail = async (email: string, code: string) => {
    const message = {
        from: config.SMTP_FROM,
        to: email,
        subject: "Verify your email address",
        text: `Your verification code is: ${code}`,
        html: `<b>Your verification code is: ${code}</b>`,
    };
    await transporter.sendMail(message);
};

export const sendPasswordResetEmail = async (email: string, token: string) => {
    const resetLink = `${config.FRONTEND_URL}/reset-password?token=${token}`;

    const message = {
        from: config.SMTP_FROM,
        to: email,
        subject: "Reset your password",
        text: `You requested a password reset. Click the link to reset your password: ${resetLink}`,
        html: `
            <h3>Reset your password</h3>
            <p>You requested a password reset. Click the link below to reset your password:</p>
            <a href="${resetLink}">Reset Password</a>
            <p>If you didn't request this, please ignore this email.</p>
        `,
    };
    logger.info(`[MAILER] Sending password reset email to: ${email}`);
    await transporter.sendMail(message);
};

export const sendReportReplyEmail = async (
    email: string,
    fullName: string,
    reportId: string,
    subject: string,
    replyMessage: string
) => {
    const reportLink = `${config.FRONTEND_URL}/reports/${reportId}`;
    const shortId = reportId.slice(0, 8);
    const safeFullName = escapeHtml(fullName);
    const safeSubject = escapeHtml(subject);
    const safeReplyHtml = escapeHtml(replyMessage).replace(/\n/g, "<br/>");

    const message = {
        from: config.SMTP_FROM,
        to: email,
        subject: `[FieldMax Bantuan #${shortId}] Balasan baru: ${subject}`,
        text: `Halo ${fullName},\n\nTim dukungan FieldMax telah membalas laporan Anda (#${shortId} - ${subject}):\n\n"${replyMessage}"\n\nLihat detail laporan di: ${reportLink}`,
        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
                <h3>Balasan Baru untuk Tiket Bantuan #${shortId}</h3>
                <p>Halo <strong>${safeFullName}</strong>,</p>
                <p>Tim dukungan FieldMax telah membalas laporan Anda berjudul <strong>${safeSubject}</strong>:</p>
                <blockquote style="border-left: 4px solid #2563eb; padding-left: 12px; margin: 16px 0; color: #374151;">
                    ${safeReplyHtml}
                </blockquote>
                <p>
                    <a href="${reportLink}" style="display: inline-block; padding: 10px 18px; background-color: #2563eb; color: #ffffff; text-decoration: none; border-radius: 6px;">
                        Lihat Percakapan
                    </a>
                </p>
            </div>
        `,
    };
    await transporter.sendMail(message);
};

export const sendReportResolvedEmail = async (
    email: string,
    fullName: string,
    reportId: string,
    subject: string
) => {
    const reportLink = `${config.FRONTEND_URL}/reports/${reportId}`;
    const shortId = reportId.slice(0, 8);
    const safeFullName = escapeHtml(fullName);
    const safeSubject = escapeHtml(subject);

    const message = {
        from: config.SMTP_FROM,
        to: email,
        subject: `[FieldMax Bantuan #${shortId}] Laporan selesai: ${subject}`,
        text: `Halo ${fullName},\n\nLaporan Anda (#${shortId} - ${subject}) telah ditandai selesai oleh tim dukungan FieldMax.\n\nLihat riwayat laporan di: ${reportLink}`,
        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
                <h3>Tiket Bantuan #${shortId} Telah Diselesaikan</h3>
                <p>Halo <strong>${safeFullName}</strong>,</p>
                <p>Laporan Anda berjudul <strong>${safeSubject}</strong> telah ditandai selesai oleh tim dukungan FieldMax.</p>
                <p>
                    <a href="${reportLink}" style="display: inline-block; padding: 10px 18px; background-color: #059669; color: #ffffff; text-decoration: none; border-radius: 6px;">
                        Lihat Detail Laporan
                    </a>
                </p>
            </div>
        `,
    };
    await transporter.sendMail(message);
};

interface RescheduleEmailParams {
    to: string;
    recipientName: string;
    customerName: string;
    venueName: string;
    fieldName: string;
    bookingId: string;
    oldDate: string;
    oldTime: string;
    newDate: string;
    newTime: string;
    reason?: string | null;
    rejectionReason?: string | null;
}

export const sendRescheduleRequestEmail = async (
    params: RescheduleEmailParams
) => {
    const manageLink = `${config.FRONTEND_URL}/renter/bookings`;
    const shortId = params.bookingId.slice(0, 8).toUpperCase();
    const reasonBlock = params.reason
        ? `<p><strong>Alasan Pelanggan:</strong> ${escapeHtml(params.reason)}</p>`
        : "";

    await transporter.sendMail({
        from: config.SMTP_FROM,
        to: params.to,
        subject: `[FieldMax] Pengajuan Perubahan Jadwal #${shortId}`,
        text: `Halo ${params.recipientName},\n\nPelanggan ${params.customerName} mengajukan perubahan jadwal untuk pemesanan #${shortId} (${params.venueName} - ${params.fieldName}).\n\nJadwal Lama: ${params.oldDate} (${params.oldTime})\nJadwal Baru: ${params.newDate} (${params.newTime})\n${params.reason ? `Alasan: ${params.reason}\n` : ""}\nSilakan tinjau pengajuan ini di: ${manageLink}`,
        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
                <h3>Pengajuan Perubahan Jadwal (#${shortId})</h3>
                <p>Halo <strong>${escapeHtml(params.recipientName)}</strong>,</p>
                <p>Pelanggan <strong>${escapeHtml(params.customerName)}</strong> mengajukan perubahan jadwal untuk <strong>${escapeHtml(params.venueName)} - ${escapeHtml(params.fieldName)}</strong>:</p>
                <ul>
                    <li><strong>Jadwal Lama:</strong> ${escapeHtml(params.oldDate)} pukul ${escapeHtml(params.oldTime)}</li>
                    <li><strong>Jadwal Baru yang Diajukan:</strong> ${escapeHtml(params.newDate)} pukul ${escapeHtml(params.newTime)}</li>
                </ul>
                ${reasonBlock}
                <p>
                    <a href="${manageLink}" style="display: inline-block; padding: 10px 18px; background-color: #2563eb; color: #ffffff; text-decoration: none; border-radius: 6px;">
                        Tinjau Pengajuan di Dashboard
                    </a>
                </p>
            </div>
        `,
    });
};

export const sendRescheduleApprovedEmail = async (
    params: Omit<RescheduleEmailParams, "customerName">
) => {
    const bookingLink = `${config.FRONTEND_URL}/bookings/${params.bookingId}`;
    const shortId = params.bookingId.slice(0, 8).toUpperCase();

    await transporter.sendMail({
        from: config.SMTP_FROM,
        to: params.to,
        subject: `[FieldMax] Perubahan Jadwal Disetujui #${shortId}`,
        text: `Halo ${params.recipientName},\n\nPengajuan perubahan jadwal Anda untuk pemesanan #${shortId} (${params.venueName} - ${params.fieldName}) telah DISETUJUI.\n\nJadwal Terbaru: ${params.newDate} (${params.newTime})\n\nLihat tiket Anda di: ${bookingLink}`,
        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
                <h3>Perubahan Jadwal Disetujui (#${shortId})</h3>
                <p>Halo <strong>${escapeHtml(params.recipientName)}</strong>,</p>
                <p>Pengajuan perubahan jadwal Anda untuk <strong>${escapeHtml(params.venueName)} - ${escapeHtml(params.fieldName)}</strong> telah disetujui oleh Mitra.</p>
                <ul>
                    <li><strong>Jadwal Sebelumnya:</strong> ${escapeHtml(params.oldDate)} pukul ${escapeHtml(params.oldTime)}</li>
                    <li><strong>Jadwal Terbaru:</strong> ${escapeHtml(params.newDate)} pukul ${escapeHtml(params.newTime)}</li>
                </ul>
                <p>QR Code tiket Anda tetap sama dan sudah otomatis berlaku untuk jadwal baru.</p>
                <p>
                    <a href="${bookingLink}" style="display: inline-block; padding: 10px 18px; background-color: #059669; color: #ffffff; text-decoration: none; border-radius: 6px;">
                        Lihat Tiket Terbaru
                    </a>
                </p>
            </div>
        `,
    });
};

export const sendRescheduleRejectedEmail = async (
    params: Omit<RescheduleEmailParams, "customerName">
) => {
    const bookingLink = `${config.FRONTEND_URL}/bookings/${params.bookingId}`;
    const shortId = params.bookingId.slice(0, 8).toUpperCase();
    const rejectionText = escapeHtml(params.rejectionReason || "-");

    await transporter.sendMail({
        from: config.SMTP_FROM,
        to: params.to,
        subject: `[FieldMax] Pengajuan Perubahan Jadwal Ditolak #${shortId}`,
        text: `Halo ${params.recipientName},\n\nPengajuan perubahan jadwal Anda untuk pemesanan #${shortId} (${params.venueName} - ${params.fieldName}) ke ${params.newDate} (${params.newTime}) DITOLAK.\n\nAlasan Mitra: ${params.rejectionReason || "-"}\n\nJadwal awal Anda (${params.oldDate} pukul ${params.oldTime}) tetap berlaku. Lihat tiket di: ${bookingLink}`,
        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
                <h3>Pengajuan Perubahan Jadwal Ditolak (#${shortId})</h3>
                <p>Halo <strong>${escapeHtml(params.recipientName)}</strong>,</p>
                <p>Mohon maaf, pengajuan perubahan jadwal Anda untuk <strong>${escapeHtml(params.venueName)} - ${escapeHtml(params.fieldName)}</strong> ke <strong>${escapeHtml(params.newDate)} pukul ${escapeHtml(params.newTime)}</strong> ditolak oleh Mitra.</p>
                <blockquote style="border-left: 4px solid #dc2626; padding-left: 12px; margin: 16px 0; color: #374151;">
                    <strong>Alasan Penolakan:</strong> ${rejectionText}
                </blockquote>
                <p>Jadwal pemesanan awal Anda (<strong>${escapeHtml(params.oldDate)} pukul ${escapeHtml(params.oldTime)}</strong>) tetap berlaku.</p>
                <p>
                    <a href="${bookingLink}" style="display: inline-block; padding: 10px 18px; background-color: #2563eb; color: #ffffff; text-decoration: none; border-radius: 6px;">
                        Lihat Detail Tiket
                    </a>
                </p>
            </div>
        `,
    });
};

interface BookingCancellationEmailParams {
    to: string;
    recipientName: string;
    venueName: string;
    fieldName: string;
    bookingId: string;
    bookingDate: string;
    bookingTime: string;
    reason?: string | null;
    actorName?: string;
    amount?: number;
}

export const sendBookingCancelledByUserEmail = async (
    params: BookingCancellationEmailParams
) => {
    const manageLink = `${config.FRONTEND_URL}/renter/bookings`;
    const shortId = params.bookingId.slice(0, 8).toUpperCase();
    const reasonBlock = params.reason
        ? `<p><strong>Alasan Pelanggan:</strong> ${escapeHtml(params.reason)}</p>`
        : "";

    await transporter.sendMail({
        from: config.SMTP_FROM,
        to: params.to,
        subject: `[FieldMax] Pemesanan #${shortId} Dibatalkan oleh Pelanggan`,
        text: `Halo ${params.recipientName},\n\nPelanggan ${params.actorName || "-"} telah membatalkan pemesanan #${shortId} (${params.venueName} - ${params.fieldName}) untuk jadwal ${params.bookingDate} pukul ${params.bookingTime}.\n${params.reason ? `Alasan: ${params.reason}\n` : ""}\nSlot waktu tersebut telah dibuka kembali secara otomatis. Kelola pemesanan di: ${manageLink}`,
        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
                <h3>Pemesanan #${shortId} Dibatalkan</h3>
                <p>Halo <strong>${escapeHtml(params.recipientName)}</strong>,</p>
                <p>Pelanggan <strong>${escapeHtml(params.actorName || "-")}</strong> telah membatalkan pemesanan untuk <strong>${escapeHtml(params.venueName)} - ${escapeHtml(params.fieldName)}</strong>:</p>
                <ul>
                    <li><strong>Jadwal:</strong> ${escapeHtml(params.bookingDate)} pukul ${escapeHtml(params.bookingTime)}</li>
                </ul>
                ${reasonBlock}
                <p>Slot waktu tersebut kini kembali tersedia untuk pemesanan lain.</p>
                <p>
                    <a href="${manageLink}" style="display: inline-block; padding: 10px 18px; background-color: #2563eb; color: #ffffff; text-decoration: none; border-radius: 6px;">
                        Lihat Daftar Pemesanan
                    </a>
                </p>
            </div>
        `,
    });
};

export const sendBookingCancelledByRenterEmail = async (
    params: BookingCancellationEmailParams
) => {
    const bookingLink = `${config.FRONTEND_URL}/bookings/${params.bookingId}`;
    const shortId = params.bookingId.slice(0, 8).toUpperCase();
    const formattedAmount = params.amount
        ? `Rp ${Math.round(params.amount).toLocaleString("id-ID")}`
        : "100%";

    await transporter.sendMail({
        from: config.SMTP_FROM,
        to: params.to,
        subject: `[FieldMax] Pemesanan #${shortId} Dibatalkan oleh Mitra (Refund 100%)`,
        text: `Halo ${params.recipientName},\n\nMohon maaf, pemesanan #${shortId} (${params.venueName} - ${params.fieldName}) pada ${params.bookingDate} pukul ${params.bookingTime} dibatalkan oleh Mitra.\n\nAlasan Mitra: ${params.reason || "-"}\n\nAnda berhak atas pengembalian dana penuh sebesar ${formattedAmount}. Silakan lengkapi data rekening/e-wallet tujuan refund di halaman tiket Anda: ${bookingLink}`,
        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
                <h3>Pemesanan #${shortId} Dibatalkan oleh Mitra</h3>
                <p>Halo <strong>${escapeHtml(params.recipientName)}</strong>,</p>
                <p>Mohon maaf, pemesanan Anda untuk <strong>${escapeHtml(params.venueName)} - ${escapeHtml(params.fieldName)}</strong> pada <strong>${escapeHtml(params.bookingDate)} pukul ${escapeHtml(params.bookingTime)}</strong> harus dibatalkan oleh pihak Mitra.</p>
                <blockquote style="border-left: 4px solid #dc2626; padding-left: 12px; margin: 16px 0; color: #374151;">
                    <strong>Alasan Pembatalan:</strong> ${escapeHtml(params.reason || "-")}
                </blockquote>
                <p>Anda berhak atas <strong>pengembalian dana penuh (100% — ${escapeHtml(formattedAmount)})</strong>. Silakan lengkapi data rekening bank atau e-wallet tujuan pengembalian dana pada halaman detail tiket Anda.</p>
                <p>
                    <a href="${bookingLink}" style="display: inline-block; padding: 10px 18px; background-color: #2563eb; color: #ffffff; text-decoration: none; border-radius: 6px;">
                        Lengkapi Data Rekening Refund
                    </a>
                </p>
            </div>
        `,
    });
};

export const sendRefundProcessedEmail = async (params: {
    to: string;
    recipientName: string;
    venueName: string;
    fieldName: string;
    bookingId: string;
    amount: number;
    bankName: string;
    accountNumber: string;
    refundReference: string;
    adminNote?: string | null;
}) => {
    const bookingLink = `${config.FRONTEND_URL}/bookings/${params.bookingId}`;
    const shortId = params.bookingId.slice(0, 8).toUpperCase();
    const formattedAmount = `Rp ${Math.round(params.amount).toLocaleString("id-ID")}`;

    await transporter.sendMail({
        from: config.SMTP_FROM,
        to: params.to,
        subject: `[FieldMax] Pengembalian Dana (Refund) Selesai #${shortId}`,
        text: `Halo ${params.recipientName},\n\nPengembalian dana untuk pemesanan #${shortId} (${params.venueName} - ${params.fieldName}) sebesar ${formattedAmount} telah ditransfer ke ${params.bankName} (${params.accountNumber}).\nNomor Referensi: ${params.refundReference}\n${params.adminNote ? `Catatan: ${params.adminNote}\n` : ""}\nLihat detail di: ${bookingLink}`,
        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
                <h3>Pengembalian Dana Selesai (#${shortId})</h3>
                <p>Halo <strong>${escapeHtml(params.recipientName)}</strong>,</p>
                <p>Pengembalian dana untuk pemesanan <strong>${escapeHtml(params.venueName)} - ${escapeHtml(params.fieldName)}</strong> telah kami proses:</p>
                <ul>
                    <li><strong>Nominal Refund:</strong> ${escapeHtml(formattedAmount)}</li>
                    <li><strong>Tujuan Transfer:</strong> ${escapeHtml(params.bankName)} (${escapeHtml(params.accountNumber)})</li>
                    <li><strong>Nomor Referensi:</strong> ${escapeHtml(params.refundReference)}</li>
                </ul>
                ${params.adminNote ? `<p><strong>Catatan Admin:</strong> ${escapeHtml(params.adminNote)}</p>` : ""}
                <p>
                    <a href="${bookingLink}" style="display: inline-block; padding: 10px 18px; background-color: #059669; color: #ffffff; text-decoration: none; border-radius: 6px;">
                        Lihat Detail Tiket
                    </a>
                </p>
            </div>
        `,
    });
};
