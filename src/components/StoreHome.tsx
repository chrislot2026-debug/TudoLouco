import { useState } from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { HERO_BANNER_IMAGE } from '../data/officialCatalog';
import type { ProductItem } from '../utils/marketplaceRules';
import { ProductCard } from './ProductCard';

interface StoreHomeProps {
  products: ProductItem[];
  storeNotice: string;
  onAddToCart: (product: ProductItem) => void;
  onOpenSeller: (sellerUid: string) => void;
  onNavigateSearch: () => void;
  onNavigatePublish: () => void;
}

export function StoreHome({
  products,
  storeNotice,
  onAddToCart,
  onOpenSeller,
  onNavigateSearch,
  onNavigatePublish,
}: StoreHomeProps) {
  const [heroError, setHeroError] = useState(false);

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-16">
      {storeNotice && (
        <div className="bg-white border border-[#E5E2DC] rounded-lg px-4 py-2.5 text-xs text-[#4B4A45] flex items-center justify-between gap-4">
          <span>{storeNotice}</span>
          <span className="text-[#6B6860] whitespace-nowrap shrink-0">Curadoria ativa</span>
        </div>
      )}

      {/* Section 1: Storefront Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-5 bg-white border border-[#E5E2DC] rounded-xl p-8 lg:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-5">
            <p className="text-xs font-medium text-[#6B6860] tracking-wide">
              Acervo Geral · Vendedores Verificados
            </p>
            <h1 className="font-display text-4xl lg:text-[2.75rem] font-semibold leading-[1.1] text-[#121212] [text-wrap:balance]">
              Uma loja extraordinária onde você encontra e vende de tudo.
            </h1>
            <p className="text-base text-[#4B4A45] leading-relaxed">
              De baralhos raros de colecionador e equipamentos raros a arquivos digitais exclusivos.
              Cada vendedor passa por verificação Google e avaliação de confiança antes de publicar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onNavigateSearch}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Explorar catálogo</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onNavigatePublish}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#121212] bg-[#F8F7F4] border border-[#D8D4CB] rounded-lg hover:bg-[#EFECE6] transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Colocar à venda</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl overflow-hidden border border-[#E5E2DC] bg-[#EFECE6] min-h-[300px]">
          {!heroError ? (
            <img
              src={HERO_BANNER_IMAGE}
              alt="Seleção editorial TudoLouco com baralho colecionador, câmera clássica e fones de estúdio"
              referrerPolicy="no-referrer"
              onError={() => setHeroError(true)}
              className="w-full h-full object-cover min-h-[300px] lg:h-full"
            />
          ) : (
            <div className="w-full h-full min-h-[300px] flex items-center justify-center p-10 bg-gradient-to-br from-[#EFECE6] to-[#DFDBD2]">
              <span className="font-display text-2xl text-[#4B4A45]">TudoLouco Acervo</span>
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Featured Collection Grid */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E2DC] pb-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#121212]">
              Vitrine de Produtos e Publicações
            </h2>
            <p className="text-sm text-[#5C5A54]">
              Itens exclusivos, baralhos ilustrados, links externos e downloads diretos.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateSearch}
            className="text-sm font-medium text-[#121212] underline underline-offset-4 hover:text-[#4B4A45] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Buscar produtos e perfis
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((item) => (
            <ProductCard
              key={item.id}
              product={item}
              onAddToCart={onAddToCart}
              onOpenSeller={onOpenSeller}
            />
          ))}
        </div>
      </section>

      {/* Section 3: Seller Confidence & Security Charter */}
      <section className="bg-white border border-[#E5E2DC] rounded-xl p-8 lg:p-10 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F5132]">
            <ShieldCheck className="w-4 h-4" />
            <span>Identidade Verificada</span>
          </div>
          <h3 className="text-base font-semibold text-[#121212]">
            Cadastro real via Google
          </h3>
          <p className="text-sm text-[#5C5A54] leading-relaxed">
            Sem perfis falsos. Cada vendedor confirma sua conta Google, vincula seu domínio de site e escolhe sua foto de perfil antes de anunciar.
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#6B6860]">Avaliação Automática</p>
          <h3 className="text-base font-semibold text-[#121212]">
            Pontuação de confiança na publicação
          </h3>
          <p className="text-sm text-[#5C5A54] leading-relaxed">
            Anúncios são categorizados e pontuados automaticamente para garantir clareza, procedência e segurança tanto para quem vende quanto para quem compra.
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#6B6860]">Módulo Pro 100 MB</p>
          <h3 className="text-base font-semibold text-[#121212]">
            Download direto sem telas extras
          </h3>
          <p className="text-sm text-[#5C5A54] leading-relaxed">
            Publicações com arquivos habilitados pelo módulo pago de até 100 MB baixam imediatamente ao clicar, sem redirecionamentos ou popups.
          </p>
        </div>
      </section>
    </div>
  );
}
