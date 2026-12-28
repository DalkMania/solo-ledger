import type { EmailSender } from "./email-sender.js";

import { MemoryEmailSender } from "./memory.email-sender.js";
import { ResendEmailSender } from "./resend.email-sender.js";

export type EmailSenderConfig
  = | { driver: "resend"; apiKey: string; fromAddress: string }
    | { driver: "memory" };

export function createEmailSender(config: EmailSenderConfig): EmailSender {
  switch (config.driver) {
    case "resend":
      return new ResendEmailSender({
        apiKey: config.apiKey,
        fromAddress: config.fromAddress,
      });
    case "memory":
      return new MemoryEmailSender();
  }
}

export type { EmailAttachment, EmailSender, SendEmailPayload, SendEmailResult } from "./email-sender.js";
export { MemoryEmailSender, ResendEmailSender };
