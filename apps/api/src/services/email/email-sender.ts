import type { Buffer } from "node:buffer";

export type EmailAttachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
};

export type SendEmailPayload = {
  to: string;
  subject: string;
  text: string;
  attachments?: EmailAttachment[];
};

export type SendEmailResult = {
  messageId: string;
};

export type EmailSender = {
  sendEmail: (payload: SendEmailPayload) => Promise<SendEmailResult>;
};
