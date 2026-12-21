import { site } from "@/config/site";

/**
 * Builds a wa.me click-to-chat link with a pre-filled message.
 * Returns null while the business number is not configured.
 */
export function whatsappLink(message: string): string | null {
  const number = site.whatsappNumber.replace(/\D/g, "");
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
