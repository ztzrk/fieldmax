import nodemailer from "nodemailer";
import { config } from "../config/env";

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
    console.log(`[MAILER] Sending password reset email to: ${email}`);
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

    const message = {
        from: config.SMTP_FROM,
        to: email,
        subject: `[FieldMax Bantuan #${shortId}] Balasan baru: ${subject}`,
        text: `Halo ${fullName},\n\nTim dukungan FieldMax telah membalas laporan Anda (#${shortId} - ${subject}):\n\n"${replyMessage}"\n\nLihat detail laporan di: ${reportLink}`,
        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
                <h3>Balasan Baru untuk Tiket Bantuan #${shortId}</h3>
                <p>Halo <strong>${fullName}</strong>,</p>
                <p>Tim dukungan FieldMax telah membalas laporan Anda berjudul <strong>${subject}</strong>:</p>
                <blockquote style="border-left: 4px solid #2563eb; padding-left: 12px; margin: 16px 0; color: #374151;">
                    ${replyMessage.replace(/\n/g, "<br/>")}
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

    const message = {
        from: config.SMTP_FROM,
        to: email,
        subject: `[FieldMax Bantuan #${shortId}] Laporan selesai: ${subject}`,
        text: `Halo ${fullName},\n\nLaporan Anda (#${shortId} - ${subject}) telah ditandai selesai oleh tim dukungan FieldMax.\n\nLihat riwayat laporan di: ${reportLink}`,
        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
                <h3>Tiket Bantuan #${shortId} Telah Diselesaikan</h3>
                <p>Halo <strong>${fullName}</strong>,</p>
                <p>Laporan Anda berjudul <strong>${subject}</strong> telah ditandai selesai oleh tim dukungan FieldMax.</p>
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
