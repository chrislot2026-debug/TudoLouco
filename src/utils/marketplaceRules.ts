export const MAX_UPLOAD_BYTES = 104_857_600; // 100 MB
export const MODULE_PRICE_CENTS = 2990; // R$ 29,90
export const ROOT_ADMIN_EMAIL = 'chrislot2026@gmail.com';

export type SearchTabMode = 'two_tabs' | 'one_tab';
export type SearchSubTab = 'products' | 'profiles';

export interface ProfilePublic {
  uid: string;
  username: string;
  handle: string;
  websiteDomain: string;
  photoUrl: string;
  bio: string;
  confidenceScore: number;
  isVerifiedSeller: boolean;
  hasPaidUploadModule: boolean;
  isSuspended: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductItem {
  id: string;
  sellerUid: string;
  sellerName: string;
  sellerHandle: string;
  title: string;
  description: string;
  category: string;
  priceCents: number;
  imageUrl: string;
  externalLink: string;
  downloadFileId: string;
  downloadFileName: string;
  downloadFileSizeBytes: number;
  decisionTrustScore: number;
  decisionCategory: string;
  decisionApproved: boolean;
  status: 'active' | 'flagged' | 'removed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PrivateMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderHandle: string;
  recipientUid: string;
  recipientName: string;
  recipientHandle: string;
  body: string;
  read: boolean;
  createdAt?: unknown;
}

export function normalizeHandle(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 24);
}

export function isValidHandleFormat(handle: string): boolean {
  return /^[a-z0-9_]{3,24}$/.test(handle);
}

export function sanitizeExternalHref(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function normalizeDomainUrl(raw: string): {
  valid: boolean;
  domain: string;
  href: string;
} {
  const trimmed = raw.trim();
  if (!trimmed || /^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return { valid: false, domain: '', href: '' };
  }
  const href = sanitizeExternalHref(trimmed);
  if (!href) {
    return { valid: false, domain: '', href: '' };
  }
  try {
    const parsed = new URL(href);
    const domain = parsed.hostname.toLowerCase();
    if (
      domain === 'localhost' ||
      domain === '127.0.0.1' ||
      domain.endsWith('.local') ||
      domain.length < 3 ||
      domain.length > 160
    ) {
      return { valid: false, domain: '', href: '' };
    }
    return { valid: true, domain, href };
  } catch {
    return { valid: false, domain: '', href: '' };
  }
}

const CONSUMER_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'hotmail.com',
  'outlook.com',
  'yahoo.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
]);

export function suggestDomainFromEmail(email: string): string {
  const cleaned = email.trim().toLowerCase();
  const atIndex = cleaned.indexOf('@');
  if (atIndex <= 0) return 'minhaloja.com.br';
  const localPart = cleaned
    .slice(0, atIndex)
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 20) || 'loja';
  const domainPart = cleaned.slice(atIndex + 1);
  if (domainPart && !CONSUMER_EMAIL_DOMAINS.has(domainPart) && domainPart.includes('.')) {
    return domainPart;
  }
  return `${localPart}.tudolouco.com.br`;
}

export function validateUploadFileSize(bytes: number): { valid: boolean; error?: string } {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return { valid: false, error: 'Selecione um arquivo válido para envio.' };
  }
  if (bytes > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      error: 'O arquivo ultrapassa o limite máximo de 100 MB do módulo pago.',
    };
  }
  return { valid: true };
}

export function formatBrl(cents: number): string {
  const safe = Number.isFinite(cents) ? cents : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(safe / 100);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export function getVisibleSearchTabs(
  searchTabMode: SearchTabMode
): Array<{ id: SearchSubTab; label: string }> {
  if (searchTabMode === 'one_tab') {
    return [{ id: 'products', label: 'Produtos' }];
  }
  return [
    { id: 'products', label: 'Buscar Compra' },
    { id: 'profiles', label: 'Buscar Terceiro' },
  ];
}

export function filterProducts(
  items: ProductItem[],
  query: string,
  categoryFilter = 'all'
): ProductItem[] {
  const q = query.trim().toLowerCase();
  return items.filter((item) => {
    if (item.status !== 'active') return false;
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.sellerName.toLowerCase().includes(q) ||
      item.sellerHandle.toLowerCase().includes(q)
    );
  });
}

export function filterProfiles(profiles: ProfilePublic[], query: string): ProfilePublic[] {
  const q = query.trim().toLowerCase().replace(/^@/, '');
  return profiles.filter((profile) => {
    if (profile.isSuspended) return false;
    if (!q) return true;
    return (
      profile.username.toLowerCase().includes(q) ||
      profile.handle.toLowerCase().includes(q) ||
      profile.websiteDomain.toLowerCase().includes(q)
    );
  });
}
