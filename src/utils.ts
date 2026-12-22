export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to legacy copy */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    area.style.top = '0';
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function buildInviteUrl(code: string): string {
  return `${window.location.origin}${window.location.pathname}?oda=${encodeURIComponent(code)}`;
}

export function clearInviteQuery(): void {
  try {
    window.history.replaceState({}, '', `${window.location.pathname}${window.location.hash}`);
  } catch {
    /* ignore */
  }
}

export function readInviteCode(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('oda') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  } catch {
    return '';
  }
}

export function formatSeconds(ms: number): string {
  return Math.max(0, ms / 1000).toFixed(1).replace('.', ',');
}
