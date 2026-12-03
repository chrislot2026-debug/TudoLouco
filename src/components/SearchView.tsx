import { useEffect, useState } from 'react';
import { ArrowRight, Globe, Search, ShieldCheck, User } from 'lucide-react';
import {
  filterProducts,
  filterProfiles,
  getVisibleSearchTabs,
  sanitizeExternalHref,
  type ProductItem,
  type ProfilePublic,
  type SearchSubTab,
  type SearchTabMode,
} from '../utils/marketplaceRules';
import { ProductCard } from './ProductCard';

interface SearchViewProps {
  searchTabMode: SearchTabMode;
  products: ProductItem[];
  profiles: ProfilePublic[];
  onAddToCart: (product: ProductItem) => void;
  onOpenSeller: (sellerUid: string) => void;
}

const CATEGORY_OPTIONS = [
  { id: 'all', label: 'Todas as categorias' },
  { id: 'baralhos_colecionaveis', label: 'Baralhos & Colecionáveis' },
  { id: 'eletronicos_audio', label: 'Eletrônicos & Áudio' },
  { id: 'arquivos_digitais', label: 'Arquivos Digitais' },
  { id: 'moda_acessorios', label: 'Moda & Acessórios' },
  { id: 'casa_arte', label: 'Casa & Arte' },
  { id: 'raridades_bizarro', label: 'Raridades & Exclusivos' },
  { id: 'outros', label: 'Diversos' },
];

export function SearchView({
  searchTabMode,
  products,
  profiles,
  onAddToCart,
  onOpenSeller,
}: SearchViewProps) {
  const visibleTabs = getVisibleSearchTabs(searchTabMode);
  const [activeTab, setActiveTab] = useState<SearchSubTab>('products');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  useEffect(() => {
    if (searchTabMode === 'one_tab') {
      setActiveTab('products');
    }
  }, [searchTabMode]);

  const matchedProducts = filterProducts(products, query, categoryFilter);
  const matchedProfiles = filterProfiles(profiles, query);

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-semibold text-[#121212]">
          {searchTabMode === 'one_tab' ? 'Buscar Produtos' : 'Buscar na Loja'}
        </h1>
        <p className="text-sm text-[#5C5A54]">
          {searchTabMode === 'one_tab'
            ? 'Exibição configurada em aba única para busca direta de produtos.'
            : 'Alterne entre Buscar Compra (produtos e publicações) e Buscar Terceiro (contas reais pelo nome ou @arroba).'}
        </p>
      </div>

      {/* Tab Bar: 1 tab when one_tab, 2 tabs when two_tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Modo de pesquisa"
          className="inline-flex items-center gap-1 p-1 bg-[#EFECE6] rounded-lg self-start"
        >
          {visibleTabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selected
                    ? 'bg-white text-[#121212] shadow-sm'
                    : 'text-[#5C5A54] hover:text-[#121212]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <span className="text-xs text-[#6B6860] font-mono-tabular">
          {activeTab === 'products'
            ? `${matchedProducts.length} produto(s) encontrado(s)`
            : `${matchedProfiles.length} conta(s) encontrada(s)`}
        </span>
      </div>

      {/* Search Input & Category Filter */}
      <div className="bg-white border border-[#E5E2DC] rounded-xl p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <label htmlFor="search-input" className="sr-only">
            Pesquisar
          </label>
          <Search className="w-4 h-4 text-[#6B6860] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              activeTab === 'products'
                ? 'Buscar produtos, baralhos, descrições ou vendedores...'
                : 'Digite o nome da pessoa, @arroba ou domínio...'
            }
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg text-[#121212] placeholder:text-[#7A776E] focus:outline-none focus:border-[#121212]"
          />
        </div>

        {activeTab === 'products' && (
          <div className="md:w-64">
            <label htmlFor="category-filter" className="sr-only">
              Filtrar por categoria
            </label>
            <select
              id="category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg text-[#121212] focus:outline-none focus:border-[#121212]"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Results */}
      {activeTab === 'products' ? (
        matchedProducts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {matchedProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={onAddToCart}
                onOpenSeller={onOpenSeller}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white border border-[#E5E2DC] rounded-xl p-12 text-center space-y-2">
            <p className="text-base font-semibold text-[#121212]">
              Nenhum produto encontrado
            </p>
            <p className="text-sm text-[#5C5A54]">
              Tente outro termo de pesquisa ou limpe o filtro de categoria.
            </p>
          </div>
        )
      ) : matchedProfiles.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {matchedProfiles.map((profile) => {
            const siteHref = sanitizeExternalHref(profile.websiteDomain);
            return (
              <div
                key={profile.uid}
                className="bg-white border border-[#E5E2DC] rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-full bg-[#EFECE6] border border-[#E5E2DC] overflow-hidden shrink-0 flex items-center justify-center">
                    {profile.photoUrl ? (
                      <img
                        src={profile.photoUrl}
                        alt={`Foto de ${profile.username}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-6 h-6 text-[#5C5A54]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-base font-semibold text-[#121212] truncate">
                        {profile.username}
                      </h2>
                      {profile.isVerifiedSeller && (
                        <ShieldCheck
                          aria-label="Vendedor verificado"
                          className="w-4 h-4 text-[#0F5132] shrink-0"
                        />
                      )}
                    </div>
                    <p className="text-xs font-mono-tabular text-[#5C5A54] truncate">
                      @{profile.handle}
                    </p>
                    {siteHref && (
                      <a
                        href={siteHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#0F5132] hover:underline truncate max-w-full"
                      >
                        <Globe className="w-3 h-3 shrink-0" />
                        <span className="truncate">{profile.websiteDomain}</span>
                      </a>
                    )}
                  </div>
                </div>

                {profile.bio && (
                  <p className="text-sm text-[#4B4A45] line-clamp-2">{profile.bio}</p>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-[#EFECE6]">
                  <span className="text-xs text-[#6B6860] font-mono-tabular">
                    Confiança {Math.round(profile.confidenceScore)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenSeller(profile.uid)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Ver publicações</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-12 text-center space-y-2">
          <p className="text-base font-semibold text-[#121212]">
            Nenhuma conta real encontrada
          </p>
          <p className="text-sm text-[#5C5A54]">
            Não exibimos usuários falsos. As contas aparecem aqui imediatamente após o cadastro concluído.
          </p>
        </div>
      )}
    </div>
  );
}
