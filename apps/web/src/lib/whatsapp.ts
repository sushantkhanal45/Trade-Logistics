/**
 * Builds a wa.me click-to-chat link with a pre-filled message.
 * Returns null while no WhatsApp number is set in Admin → Settings.
 */
export function whatsappLink(number: string | null | undefined, message: string): string | null {
  const digits = (number ?? "").replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
