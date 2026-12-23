import { Resend } from "resend";
import { config } from "./config.js";
import { logger } from "./logger.js";

const resend = new Resend(config.resendApiKey);

// Static subject: customer-controlled text never goes into headers.
const SUBJECT = "Re: your support request";

// Exported as an object so tests can replace `mailer.send`.
export const mailer = {
  async send({ to, text }) {
    const { error } = await resend.emails.send({
      from: config.mailFrom,
      to,
      subject: SUBJECT,
      text,
    });
    if (error) throw new Error(error.message || "Email provider rejected the message");
  },
};

// Sends the reply and records the outcome on the message. Never throws.
export async function deliverReply(message) {
  try {
    await mailer.send({ to: message.customerEmail, text: message.reply });
    message.deliveryStatus = "sent";
    message.deliveryError = null;
  } catch (err) {
    logger.error({ messageId: message.id, err: err.message }, "email delivery failed");
    message.deliveryStatus = "failed";
    message.deliveryError = String(err.message).slice(0, 500);
  }
  await message.save();
  return message;
}
