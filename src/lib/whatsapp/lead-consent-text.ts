import { WHATSAPP_INTERACTIVE_BODY_CHAR_LIMIT } from "./client";

/**
 * The body sent with the "Share my details" / "No thanks" buttons. The consent
 * question is platform text, so it is always there and always last, whatever
 * the model wrote. The model's text is shortened to fit WhatsApp's interactive
 * body limit rather than letting the client cut the question off.
 */
export function leadConsentBody(modelText: string, schoolName: string): string {
  const question = `Can I share your name, WhatsApp number and request with ${schoolName} so they can contact you?`;
  const room = WHATSAPP_INTERACTIVE_BODY_CHAR_LIMIT - question.length - 2;
  let text = modelText.trim();
  if (text.length > room) text = `${text.slice(0, Math.max(0, room - 1)).trimEnd()}…`;
  return text ? `${text}\n\n${question}` : question;
}
