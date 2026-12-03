import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_UPLOAD_BYTES,
  filterProducts,
  filterProfiles,
  formatBrl,
  formatBytes,
  getVisibleSearchTabs,
  isValidHandleFormat,
  normalizeDomainUrl,
  normalizeHandle,
  sanitizeExternalHref,
  suggestDomainFromEmail,
  validateUploadFileSize,
  type ProductItem,
  type ProfilePublic,
} from './marketplaceRules';

test('normalizeHandle and isValidHandleFormat clean and validate @arroba handles', () => {
  assert.equal(normalizeHandle(' @Chris_Lot! '), 'chris_lot');
  assert.equal(isValidHandleFormat('chris_lot'), true);
  assert.equal(isValidHandleFormat('ab'), false);
  assert.equal(isValidHandleFormat('a'.repeat(25)), false);
});

test('normalizeDomainUrl and sanitizeExternalHref block unsafe URLs and allow valid domains', () => {
  assert.equal(sanitizeExternalHref('javascript:alert(1)'), '');
  assert.equal(sanitizeExternalHref('data:text/html,hi'), '');
  const valid = normalizeDomainUrl('minhaloja.com.br');
  assert.equal(valid.valid, true);
  assert.equal(valid.domain, 'minhaloja.com.br');
  assert.equal(valid.href, 'https://minhaloja.com.br/');
  assert.equal(normalizeDomainUrl('localhost').valid, false);
});

test('suggestDomainFromEmail suggests corporate domain or personalized storefront domain', () => {
  assert.equal(suggestDomainFromEmail('contato@studioarte.com.br'), 'studioarte.com.br');
  assert.equal(suggestDomainFromEmail('chrislot2026@gmail.com'), 'chrislot2026.tudolouco.com.br');
});

test('validateUploadFileSize enforces 100 MB limit strictly', () => {
  assert.equal(validateUploadFileSize(0).valid, false);
  assert.equal(validateUploadFileSize(MAX_UPLOAD_BYTES).valid, true);
  assert.equal(validateUploadFileSize(MAX_UPLOAD_BYTES + 1).valid, false);
});

test('getVisibleSearchTabs returns single Produtos tab in one_tab mode and two tabs in two_tabs mode', () => {
  const oneTab = getVisibleSearchTabs('one_tab');
  assert.equal(oneTab.length, 1);
  assert.equal(oneTab[0].id, 'products');
  assert.equal(oneTab[0].label, 'Produtos');

  const twoTabs = getVisibleSearchTabs('two_tabs');
  assert.equal(twoTabs.length, 2);
  assert.equal(twoTabs[0].id, 'products');
  assert.equal(twoTabs[1].id, 'profiles');
});

test('filterProfiles searches only non-suspended real accounts by username, handle, or domain', () => {
  const profiles: ProfilePublic[] = [
    {
      uid: 'u1',
      username: 'Marina Coleções',
      handle: 'marina_cards',
      websiteDomain: 'marinacards.com.br',
      photoUrl: '',
      bio: '',
      confidenceScore: 92,
      isVerifiedSeller: true,
      hasPaidUploadModule: true,
      isSuspended: false,
    },
    {
      uid: 'u2',
      username: 'Conta Suspensa',
      handle: 'suspensa',
      websiteDomain: 'suspensa.com',
      photoUrl: '',
      bio: '',
      confidenceScore: 30,
      isVerifiedSeller: false,
      hasPaidUploadModule: false,
      isSuspended: true,
    },
  ];

  assert.equal(filterProfiles(profiles, '@marina').length, 1);
  assert.equal(filterProfiles(profiles, 'Suspensa').length, 0);
});

test('filterProducts filters active items by search query and category', () => {
  const items: ProductItem[] = [
    {
      id: 'p1',
      sellerUid: 'u1',
      sellerName: 'Marina',
      sellerHandle: 'marina_cards',
      title: 'Baralho Colecionador Ouro',
      description: 'Edição rara com cartas metálicas',
      category: 'baralhos_colecionaveis',
      priceCents: 45000,
      imageUrl: '',
      externalLink: 'https://marinacards.com.br',
      downloadFileId: '',
      downloadFileName: '',
      downloadFileSizeBytes: 0,
      decisionTrustScore: 95,
      decisionCategory: 'baralhos_colecionaveis',
      decisionApproved: true,
      status: 'active',
    },
  ];
  assert.equal(filterProducts(items, 'baralho').length, 1);
  assert.equal(filterProducts(items, 'baralho', 'eletronicos_audio').length, 0);
});

test('formatBrl and formatBytes produce clean pt-BR output', () => {
  assert.match(formatBrl(2990), /29,90/);
  assert.equal(formatBytes(1572864), '1,5 MB');
});
