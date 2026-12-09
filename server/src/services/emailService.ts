/**
 * SkillBridge AI — Resend Email Service
 *
 * Delivers transactional emails (such as Clerk password-reset codes
 * received via verified Clerk `email.created` webhooks).
 * Never logs verification codes, reset secrets, or sensitive PII.
 */

import { Resend } from "resend";
import { env } from "../config/env";

let resendClient: Resend | null = null;

function getResendClient(): Resend | null {
  if (!env.RESEND_API_KEY || !env.RESEND_API_KEY.trim()) {
    return null;
  }
  if (!resendClient) {
    resendClient = new Resend(env.RESEND_API_KEY);
  }
  return resendClient;
}

export function buildPasswordResetEmailHtml(params: {
  code: string;
  greetingName?: string;
}): string {
  const safeName = (params.greetingName ?? "")
    .replace(/[<>&"']/g, "")
    .trim();
  const greeting = safeName ? `Hi ${safeName},` : "Hello,";
  const safeCode = params.code.replace(/[<>&"']/g, "").trim();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reset your SkillBridge AI password</title>
</head>
<body style="margin:0;padding:0;background-color:#FFFCF5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1E293B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#FFFFFF;border:2px solid #1E293B;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background-color:#1E293B;padding:20px 24px;">
              <span style="font-size:20px;font-weight:800;color:#FFFFFF;letter-spacing:-0.02em;">
                Skill<span style="color:#0878F9;">Bridge</span> AI
              </span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 24px;">
              <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#1E293B;">
                Reset your SkillBridge AI password
              </h1>
              <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#475569;">
                ${greeting}
              </p>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
                We received a request to reset the password for your SkillBridge AI account. Enter the verification code below on the password reset page to continue:
              </p>
              <div style="margin:0 0 22px;padding:16px;background-color:#F8FAFC;border:2px solid #1E293B;border-radius:12px;text-align:center;">
                <span style="font-family:'Courier New',Courier,monospace;font-size:28px;font-weight:800;letter-spacing:0.22em;color:#0878F9;">
                  ${safeCode}
                </span>
              </div>
              <p style="margin:0 0 10px;font-size:13px;line-height:1.6;color:#64748B;">
                If you did not request a password reset, you can safely ignore this email. Your password will remain unchanged.
              </p>
            </td>
          </tr>
          <tr>
            <td style="border-top:1px solid #E2E8F0;padding:16px 24px;background-color:#F8FAFC;font-size:12px;color:#64748B;">
              SkillBridge AI — AI-Powered Career Guidance &amp; Skill-Gap Platform
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendPasswordResetEmail(params: {
  to: string;
  code: string;
  greetingName?: string;
}): Promise<{ sent: boolean; id?: string; reason?: string }> {
  const client = getResendClient();
  if (!client) {
    return { sent: false, reason: "RESEND_API_KEY is not configured" };
  }
  if (!env.RESEND_FROM_EMAIL || !env.RESEND_FROM_EMAIL.trim()) {
    return { sent: false, reason: "RESEND_FROM_EMAIL is not configured" };
  }

  const { data, error } = await client.emails.send({
    from: env.RESEND_FROM_EMAIL.trim(),
    to: [params.to],
    subject: "Reset your SkillBridge AI password",
    html: buildPasswordResetEmailHtml({
      code: params.code,
      greetingName: params.greetingName,
    }),
  });

  if (error) {
    throw new Error(error.message || "Resend delivery failed");
  }

  return { sent: true, id: data?.id };
}

// ── Feedback Notification Email ──────────────────────────────────────────

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface FeedbackEmailPayload {
  name: string;
  email: string;
  category: string;
  rating: number;
  message: string;
  submittedAt: Date;
  userId?: string | null;
}

export function buildFeedbackNotificationEmailHtml(params: FeedbackEmailPayload): string {
  const safeName = escapeHtml(params.name.trim());
  const safeEmail = escapeHtml(params.email.trim());
  const safeCategory = escapeHtml(params.category.trim());
  const safeMessage = escapeHtml(params.message.trim()).replace(/\r?\n/g, "<br />");
  const safeUserId = params.userId ? escapeHtml(params.userId) : "Guest (unauthenticated)";
  const stars = "★".repeat(Math.max(1, Math.min(5, params.rating))) +
    "☆".repeat(Math.max(0, 5 - Math.max(1, Math.min(5, params.rating))));
  const timestampStr = params.submittedAt.toUTCString();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>[SkillBridge AI] New Feedback Received</title>
</head>
<body style="margin:0;padding:0;background-color:#FFFCF5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1E293B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#FFFFFF;border:2px solid #1E293B;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background-color:#1E293B;padding:20px 24px;">
              <span style="font-size:20px;font-weight:800;color:#FFFFFF;letter-spacing:-0.02em;">
                Skill<span style="color:#0878F9;">Bridge</span> AI
              </span>
              <span style="float:right;font-size:12px;font-weight:600;color:#38BDF8;padding-top:4px;">
                Feedback Notification
              </span>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 24px;">
              <h1 style="margin:0 0 16px;font-size:20px;font-weight:800;color:#1E293B;">
                New Student Feedback Received
              </h1>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:20px;border:1px solid #E2E8F0;border-radius:12px;background-color:#F8FAFC;">
                <tr>
                  <td style="padding:10px 14px;font-size:13px;color:#64748B;width:140px;border-bottom:1px solid #E2E8F0;">Student Name</td>
                  <td style="padding:10px 14px;font-size:13px;font-weight:700;color:#1E293B;border-bottom:1px solid #E2E8F0;">${safeName}</td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;font-size:13px;color:#64748B;border-bottom:1px solid #E2E8F0;">Student Email</td>
                  <td style="padding:10px 14px;font-size:13px;font-weight:600;color:#0878F9;border-bottom:1px solid #E2E8F0;">${safeEmail}</td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;font-size:13px;color:#64748B;border-bottom:1px solid #E2E8F0;">Category</td>
                  <td style="padding:10px 14px;font-size:13px;font-weight:600;color:#1E293B;border-bottom:1px solid #E2E8F0;">${safeCategory}</td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;font-size:13px;color:#64748B;border-bottom:1px solid #E2E8F0;">Rating</td>
                  <td style="padding:10px 14px;font-size:14px;font-weight:700;color:#D97706;border-bottom:1px solid #E2E8F0;">${stars} (${params.rating}/5)</td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;font-size:13px;color:#64748B;border-bottom:1px solid #E2E8F0;">User ID</td>
                  <td style="padding:10px 14px;font-family:monospace;font-size:12px;color:#334155;border-bottom:1px solid #E2E8F0;">${safeUserId}</td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;font-size:13px;color:#64748B;">Submitted At</td>
                  <td style="padding:10px 14px;font-size:12px;color:#475569;">${escapeHtml(timestampStr)}</td>
                </tr>
              </table>

              <p style="margin:0 0 8px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#64748B;">
                Feedback Message
              </p>
              <div style="padding:16px;background-color:#FFFFFF;border:2px solid #1E293B;border-radius:12px;font-size:14px;line-height:1.65;color:#1E293B;">
                ${safeMessage}
              </div>
            </td>
          </tr>
          <tr>
            <td style="border-top:1px solid #E2E8F0;padding:14px 24px;background-color:#F8FAFC;font-size:12px;color:#64748B;">
              Reply directly to this email to respond to ${safeName} (${safeEmail}).
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildFeedbackNotificationText(params: FeedbackEmailPayload): string {
  const userIdStr = params.userId ? params.userId : "Guest (unauthenticated)";
  return [
    "SkillBridge AI — New Feedback Received",
    "----------------------------------------",
    `Student Name : ${params.name.trim()}`,
    `Student Email: ${params.email.trim()}`,
    `Category     : ${params.category.trim()}`,
    `Rating       : ${params.rating}/5`,
    `User ID      : ${userIdStr}`,
    `Submitted At : ${params.submittedAt.toUTCString()}`,
    "",
    "Feedback Message:",
    params.message.trim(),
  ].join("\n");
}

export async function sendFeedbackNotificationEmail(
  params: FeedbackEmailPayload
): Promise<{ sent: boolean; id?: string; reason?: string }> {
  const client = getResendClient();
  if (!client) {
    return { sent: false, reason: "RESEND_API_KEY is not configured" };
  }

  const toEmail = env.FEEDBACK_TO_EMAIL.trim();
  if (!toEmail) {
    return { sent: false, reason: "FEEDBACK_TO_EMAIL is not configured" };
  }

  const fromEmail = (env.FEEDBACK_FROM_EMAIL || env.RESEND_FROM_EMAIL).trim();
  if (!fromEmail) {
    return { sent: false, reason: "FEEDBACK_FROM_EMAIL is not configured" };
  }

  const { data, error } = await client.emails.send({
    from: fromEmail,
    to: [toEmail],
    replyTo: params.email.trim(),
    subject: "[SkillBridge AI] New Feedback Received",
    html: buildFeedbackNotificationEmailHtml(params),
    text: buildFeedbackNotificationText(params),
  });

  if (error) {
    throw new Error(error.message || "Resend feedback delivery failed");
  }

  return { sent: true, id: data?.id };
}
