// Builds a wa.me link from an already-localized message (the caller builds
// the message via its own useTranslations() call — this file only knows how
// to turn that string into a WhatsApp URL, so the pre-filled text is in
// whichever language the visitor is currently browsing in).
export function subscribeWhatsAppUrl(message: string) {
  const number = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
