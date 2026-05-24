export function maskIp(ip?: string | null): string {
  if (!ip) return "—";
  const v = ip.trim();
  if (!v) return "—";
  if (v.includes(":")) {
    const parts = v.split(":").filter(Boolean);
    if (parts.length < 2) return "•••";
    return `${parts[0]}:••••:${parts[parts.length - 1]}`;
  }
  const parts = v.split(".");
  if (parts.length !== 4) return "•••";
  return `${parts[0]}.•••.•••.${parts[3]}`;
}
