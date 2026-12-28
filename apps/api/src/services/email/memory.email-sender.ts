import type { EmailSender, SendEmailPayload, SendEmailResult } from "./email-sender.js";

export class MemoryEmailSender implements EmailSender {
  public readonly sentEmails: Array<SendEmailPayload & { messageId: string; sentAt: string }> = [];

  async sendEmail(payload: SendEmailPayload): Promise<SendEmailResult> {
    const messageId = `mem-email-${this.sentEmails.length + 1}`;
    this.sentEmails.push({
      ...payload,
      messageId,
      sentAt: new Date().toISOString(),
    });
    return { messageId };
  }
}
