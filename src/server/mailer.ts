type TransactionalEmail = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export function emailDeliveryConfigured(): boolean {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  const appUrl = process.env.APP_URL?.trim();
  if (!apiKey || !from || !appUrl) return false;

  try {
    const origin = new URL(appUrl);
    return origin.protocol === "https:" ||
      (process.env.NODE_ENV === "development" && origin.protocol === "http:");
  } catch {
    return false;
  }
}

export async function sendTransactionalEmail(email: TransactionalEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  const appUrl = process.env.APP_URL?.trim();

  if (!apiKey || !from || !appUrl) {
    throw new Error("Transactional email delivery is not configured.");
  }

  const origin = new URL(appUrl);
  if (origin.protocol !== "https:" && !(process.env.NODE_ENV === "development" && origin.protocol === "http:")) {
    throw new Error("APP_URL must use HTTPS outside development.");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email.to],
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error("Transactional email provider rejected the request.");
  }
}

export function buildVerificationEmail(to: string, token: string): TransactionalEmail {
  const base = new URL(process.env.APP_URL!);
  const verificationUrl = new URL("/", base);
  verificationUrl.searchParams.set("verifyEmail", token);

  return {
    to,
    subject: "Verify your SmartVote organization account",
    html: `<p>Welcome to SmartVote.</p><p>Verify your organization owner email using the secure link below. The link expires in 24 hours and can only be used once.</p><p><a href="${verificationUrl.toString()}">Verify email address</a></p><p>If you did not request this account, you can ignore this message.</p>`,
    text: `Welcome to SmartVote. Verify your organization owner email using this one-time link (expires in 24 hours): ${verificationUrl.toString()} If you did not request this account, ignore this message.`,
  };
}


function escapeHtml(value: string): string {
  const replacements: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return value.replace(/[&<>"']/g, (character) => replacements[character] ?? character);
}

export function buildInvitationEmail(
  to: string,
  token: string,
  organizationName: string,
  role: string,
): TransactionalEmail {
  const base = new URL(process.env.APP_URL!);
  const invitationUrl = new URL("/", base);
  invitationUrl.searchParams.set("acceptInvitation", token);
  const plainOrganizationName = organizationName.replace(/[\r\n]+/g, " ").trim().slice(0, 120);
  const safeOrganizationName = escapeHtml(plainOrganizationName);
  const safeRole = escapeHtml(role.replaceAll("_", " ").toLowerCase());

  return {
    to,
    subject: `You have been invited to ${plainOrganizationName} on SmartVote`,
    html: `<p>You have been invited to join <strong>${safeOrganizationName}</strong> on SmartVote as ${safeRole}.</p><p>Use the secure link below to accept your invitation. It expires in 72 hours and can only be used once.</p><p><a href="${invitationUrl.toString()}">Accept invitation</a></p><p>If you were not expecting this invitation, you can ignore this email.</p>`,
    text: `You have been invited to join ${plainOrganizationName} on SmartVote as ${role.replaceAll("_", " ").toLowerCase()}. Accept your one-time invitation within 72 hours: ${invitationUrl.toString()} If you were not expecting this invitation, ignore this email.`,
  };
}

export function buildPasswordResetEmail(to: string, token: string): TransactionalEmail {
  const base = new URL(process.env.APP_URL!);
  const resetUrl = new URL("/", base);
  resetUrl.searchParams.set("resetPassword", token);

  return {
    to,
    subject: "Reset your SmartVote password",
    html: `<p>A password reset was requested for your SmartVote account.</p><p>Use the secure link below to choose a new password. The link expires in 30 minutes and can only be used once. All existing sessions will be revoked after a successful reset.</p><p><a href="${resetUrl.toString()}">Reset password</a></p><p>If you did not request this change, ignore this email. Your current password will remain unchanged.</p>`,
    text: `A password reset was requested for your SmartVote account. Use this one-time link within 30 minutes: ${resetUrl.toString()} If you did not request this change, ignore this email.`,
  };
}
