export const XTREAM_HOST = 'http://supr4k.org';

export function buildM3ULink(username: string, password: string): string {
  return `${XTREAM_HOST}/get.php?username=${username}&password=${password}&type=m3u_plus`;
}

export function buildXtreamAPI(username: string, password: string): string {
  return `${XTREAM_HOST}/player_api.php?username=${username}&password=${password}`;
}

export function buildWhatsAppMessage(customer: {
  name: string;
  xtream_username: string;
  xtream_password: string;
}): string {
  const u = customer.xtream_username || '—';
  const p = customer.xtream_password || '—';
  return `مرحباً ${customer.name} 👋\n\nهذه بيانات اشتراكك في سوبريم:\n\n👤 اليوزر: ${u}\n🔑 الباسورد: ${p}\n\n📺 رابط الهوست:\n${XTREAM_HOST}\n\n🌐 صفحتك بالموقع:\nhttps://supr4k.com/my-account\n\nأي استفسار أو مشكلة، كلمني مباشرة وأنا حاضر 👌`;
}

export function buildWhatsAppURL(phone: string, message?: string): string {
  const cleaned = phone.replace(/^\+/, '');
  if (message) {
    return `https://wa.me/${cleaned}?text=${encodeURIComponent(message)}`;
  }
  return `https://wa.me/${cleaned}`;
}
