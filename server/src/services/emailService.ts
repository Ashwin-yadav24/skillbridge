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
