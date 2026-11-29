export function largerListingPhoto(value: string, size: 640 | 1600) {
  if (!URL.canParse(value)) return value;
  const url = new URL(value);
  if (url.protocol !== "https:" || !/(^|\.)ebayimg\.com$/i.test(url.hostname)) return value;
  const match = url.pathname.match(/\/s-l(\d+)\.(?:jpe?g|png|webp)$/i);
  if (!match || Number(match[1]) >= size) return value;
  url.pathname = url.pathname.replace(/^\/thumbs\//, "/").replace(/\/s-l\d+(\.[a-z]+)$/i, `/s-l${size}$1`);
  return url.toString();
}
