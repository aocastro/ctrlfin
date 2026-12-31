const RESEND_API_URL = "https://api.resend.com/emails";
const DEFAULT_EMAIL_FROM = "CtrlFin <noreply@ctrlfin.vercel.app>";

export interface EmailSendResult {
  sent: boolean;
  previewUrl: string;
  error?: string;
}

function getAppUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.AUTH_URL ||
    "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendResendEmail({
  to,
  subject,
  html,
  previewUrl,
}: {
  to: string;
  subject: string;
  html: string;
  previewUrl: string;
}): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();

  if (!apiKey) {
    return { sent: false, previewUrl };
  }

  const from = process.env.EMAIL_FROM?.trim() || DEFAULT_EMAIL_FROM;

  try {
    const response = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error");
      console.error("Resend API error:", response.status, errorText);
      return {
        sent: false,
        previewUrl,
        error: `Resend API responded with ${response.status}`,
      };
    }

    return { sent: true, previewUrl };
  } catch (error) {
    console.error("Failed to send email via Resend:", error);
    return {
      sent: false,
      previewUrl,
      error: error instanceof Error ? error.message : "Failed to send email",
    };
  }
}

export async function sendFamilyInviteEmail({
  to,
  familyName,
  inviterName,
  token,
}: {
  to: string;
  familyName: string;
  inviterName: string;
  token: string;
}): Promise<EmailSendResult> {
  const previewUrl = `${getAppUrl()}/invite/${encodeURIComponent(token)}`;
  const safeFamily = escapeHtml(familyName);
  const safeInviter = escapeHtml(inviterName);
  const safeUrl = escapeHtml(previewUrl);

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px; color: #0f172a;">
      <h1 style="font-size: 22px; margin: 0 0 16px;">Convite para a família ${safeFamily}</h1>
      <p style="font-size: 15px; line-height: 1.6; margin: 0 0 24px;">
        <strong>${safeInviter}</strong> convidou você para participar da família <strong>${safeFamily}</strong> no CtrlFin.
      </p>
      <p style="margin: 0 0 24px;">
        <a href="${safeUrl}" style="display: inline-block; background: #0f172a; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: 600;">
          Aceitar convite
        </a>
      </p>
      <p style="font-size: 13px; color: #64748b; line-height: 1.5; margin: 0;">
        Este convite expira em 7 dias. Se o botão não funcionar, copie e cole o link abaixo no seu navegador:<br />
        <a href="${safeUrl}" style="color: #334155;">${safeUrl}</a>
      </p>
    </div>
  `.trim();

  return sendResendEmail({
    to,
    subject: `Convite para participar da família ${familyName} no CtrlFin`,
    html,
    previewUrl,
  });
}

export async function sendPasswordResetEmail({
  to,
  token,
}: {
  to: string;
  token: string;
}): Promise<EmailSendResult> {
  const previewUrl = `${getAppUrl()}/reset-password?token=${encodeURIComponent(token)}`;
  const safeUrl = escapeHtml(previewUrl);

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px; color: #0f172a;">
      <h1 style="font-size: 22px; margin: 0 0 16px;">Redefinição de senha</h1>
      <p style="font-size: 15px; line-height: 1.6; margin: 0 0 24px;">
        Recebemos uma solicitação para redefinir a senha da sua conta no CtrlFin.
      </p>
      <p style="margin: 0 0 24px;">
        <a href="${safeUrl}" style="display: inline-block; background: #0f172a; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: 600;">
          Redefinir senha
        </a>
      </p>
      <p style="font-size: 13px; color: #64748b; line-height: 1.5; margin: 0;">
        Este link expira em 1 hora. Se você não solicitou a alteração, ignore este e-mail.<br />
        <a href="${safeUrl}" style="color: #334155;">${safeUrl}</a>
      </p>
    </div>
  `.trim();

  return sendResendEmail({
    to,
    subject: "Redefinição de senha — CtrlFin",
    html,
    previewUrl,
  });
}
