export function formatMessageDate(date: string): string {
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date));
}

export function getConversationDisplayName(
  apiName: string | null | undefined,
  profileName: string | null | undefined,
  username: string | null | undefined,
  fallback: string,
): string {
  const name = apiName?.trim();
  const hasFallbackName = !name || /^Kullanıcı\s*#?\d+$/i.test(name);
  if (!hasFallbackName) return name;
  return profileName?.trim() || username?.trim() || fallback;
}
