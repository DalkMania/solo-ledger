import type { EmailSender, SendEmailPayload, SendEmailResult } from "./email-sender.js";

export class ResendEmailSender implements EmailSender {
  private readonly apiKey: string;
  private readonly fromAddress: string;

  constructor(options: { apiKey: string; fromAddress: string }) {
    this.apiKey = options.apiKey;
    this.fromAddress = options.fromAddress;
  }

  async sendEmail(payload: SendEmailPayload): Promise<SendEmailResult> {
    const response = await fetch("https://resend.com", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.fromAddress,
        to: [payload.to],
        subject: payload.subject,
        text: payload.text,
        attachments: payload.attachments?.map(att => ({
          filename: att.filename,
          content: att.content.toString("base64"),
          content_type: att.contentType ?? "application/pdf",
        })),
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Resend API error (${response.status}): ${errorBody}`);
    }

    const data = (await response.json()) as { id?: string };
    return {
      messageId: data.id ?? crypto.randomUUID(),
    };
  }
}
