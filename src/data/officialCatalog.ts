import type { ProductItem } from '../utils/marketplaceRules';

export const HERO_BANNER_IMAGE = '/src/assets/images/hero_tudo_louco_1796254859252.jpg';

// Official store showcase items only (zero fake user profiles)
export const OFFICIAL_STORE_ITEMS: ProductItem[] = [
  {
    id: 'showcase-baralho-aethelgard',
    sellerUid: 'official_store',
    sellerName: 'Acervo Oficial TudoLouco',
    sellerHandle: 'tudolouco_oficial',
    title: 'Baralho Colecionador Aethelgard — Edição Ouro',
    description:
      'Baralho completo com 54 cartas em acabamento preto fosco e folha metálica dourada. Acompanha ficha técnica de autenticidade e guia de conservação para download imediato.',
    category: 'baralhos_colecionaveis',
    priceCents: 189000,
    imageUrl: '/src/assets/images/product_baralho_ouro_1796254858941.jpg',
    externalLink: 'https://tudolouco.com.br/acervo/baralho-aethelgard',
    downloadFileId: 'baralho-aethelgard-guia',
    downloadFileName: 'Baralho_Aethelgard_Guia_Oficial.txt',
    downloadFileSizeBytes: 682,
    decisionTrustScore: 98,
    decisionCategory: 'baralhos_colecionaveis',
    decisionApproved: true,
    status: 'active',
  },
  {
    id: 'showcase-cronometro-audio',
    sellerUid: 'official_store',
    sellerName: 'Acervo Oficial TudoLouco',
    sellerHandle: 'tudolouco_oficial',
    title: 'Conjunto Cronômetro Mecânico & Interface Studio',
    description:
      'Peça rara de colecionador unindo cronômetro marítimo em latão maciço, portfólio fotográfico de tiragem limitada e interface de áudio profissional.',
    category: 'eletronicos_audio',
    priceCents: 1450000,
    imageUrl: '/src/assets/images/product_objetos_raros_1796254859329.jpg',
    externalLink: 'https://tudolouco.com.br/acervo/cronometro-studio',
    downloadFileId: '',
    downloadFileName: '',
    downloadFileSizeBytes: 0,
    decisionTrustScore: 96,
    decisionCategory: 'eletronicos_audio',
    decisionApproved: true,
    status: 'active',
  },
  {
    id: 'showcase-pacote-colecionador',
    sellerUid: 'official_store',
    sellerName: 'Acervo Oficial TudoLouco',
    sellerHandle: 'tudolouco_oficial',
    title: 'Dossiê Digital de Autenticidade & Curadoria',
    description:
      'Documento técnico oficial para vendedores de alto valor e colecionadores exigentes. Baixe a especificação completa diretamente sem sair da loja.',
    category: 'arquivos_digitais',
    priceCents: 2990,
    imageUrl: '',
    externalLink: 'https://tudolouco.com.br/acervo/dossie-curadoria',
    downloadFileId: 'baralho-aethelgard-guia',
    downloadFileName: 'Baralho_Aethelgard_Guia_Oficial.txt',
    downloadFileSizeBytes: 672,
    decisionTrustScore: 99,
    decisionCategory: 'arquivos_digitais',
    decisionApproved: true,
    status: 'active',
  },
];
