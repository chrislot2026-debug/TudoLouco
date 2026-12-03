import { useState } from 'react';
import { Shield, ShieldCheck, Trash2, UploadCloud } from 'lucide-react';
import {
  formatBrl,
  type ProductItem,
  type ProfilePublic,
  type SearchTabMode,
} from '../utils/marketplaceRules';

interface AdminViewProps {
  isAdmin: boolean;
  searchTabMode: SearchTabMode;
  storeNotice: string;
  profiles: ProfilePublic[];
  products: ProductItem[];
  onSaveMarketplaceSettings: (mode: SearchTabMode, notice: string) => Promise<void>;
  onToggleVerifySeller: (uid: string, nextValue: boolean) => Promise<void>;
  onToggleSuspendSeller: (uid: string, nextValue: boolean) => Promise<void>;
  onTogglePaidModule: (uid: string, nextValue: boolean) => Promise<void>;
  onSetProductStatus: (productId: string, status: 'active' | 'flagged' | 'removed') => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
}

export function AdminView({
  isAdmin,
  searchTabMode,
  storeNotice,
  profiles,
  products,
  onSaveMarketplaceSettings,
  onToggleVerifySeller,
  onToggleSuspendSeller,
  onTogglePaidModule,
  onSetProductStatus,
  onDeleteProduct,
}: AdminViewProps) {
  const [selectedMode, setSelectedMode] = useState<SearchTabMode>(searchTabMode);
  const [noticeInput, setNoticeInput] = useState(storeNotice);
  const [savingSettings, setSavingSettings] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-6 py-12">
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-8 text-center space-y-3">
          <Shield className="w-9 h-9 text-[#5C5A54] mx-auto" />
          <h1 className="font-display text-2xl font-semibold text-[#121212]">
            Área restrita ao Administrador
          </h1>
          <p className="text-sm text-[#5C5A54]">
            Apenas a conta administradora autorizada pode alternar o modo de abas da busca e moderar
            contas e produtos.
          </p>
        </div>
      </div>
    );
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setFeedback(null);
    setError(null);
    try {
      await onSaveMarketplaceSettings(selectedMode, noticeInput.trim());
      setFeedback('Configuração da aba de busca atualizada para toda a loja.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar configuração.');
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-10">
      <div className="space-y-2">
        <p className="text-xs font-semibold text-[#0F5132] inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4" />
          <span>Poder Administrativo Ativo</span>
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#121212]">
          Painel do Administrador
        </h1>
        <p className="text-sm text-[#5C5A54]">
          Controle se a busca exibe 1 aba (somente Produtos) ou 2 abas (Buscar Compra + Buscar
          Terceiro), gerencie contas reais, libere o módulo de 100 MB e modere anúncios.
        </p>
      </div>

      {/* Search Tab Mode & Store Notice */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white border border-[#E5E2DC] rounded-xl p-6 sm:p-8 space-y-6"
      >
        <h2 className="text-lg font-semibold text-[#121212]">
          Configuração das Abas de Pesquisa
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setSelectedMode('two_tabs')}
            className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
              selectedMode === 'two_tabs'
                ? 'border-[#121212] bg-[#F8F7F4]'
                : 'border-[#E5E2DC] bg-white hover:bg-[#F8F7F4]'
            }`}
          >
            <p className="text-sm font-semibold text-[#121212]">
              2 Abas: Buscar Compra & Buscar Terceiro
            </p>
            <p className="text-xs text-[#5C5A54] mt-1">
              Permite pesquisar produtos e também pesquisar contas reais pelo nome ou @arroba.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setSelectedMode('one_tab')}
            className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
              selectedMode === 'one_tab'
                ? 'border-[#121212] bg-[#F8F7F4]'
                : 'border-[#E5E2DC] bg-white hover:bg-[#F8F7F4]'
            }`}
          >
            <p className="text-sm font-semibold text-[#121212]">
              1 Aba: Somente Produtos
            </p>
            <p className="text-xs text-[#5C5A54] mt-1">
              Oculta a busca de contas e exibe exclusivamente a aba única de Produtos.
            </p>
          </button>
        </div>

        <div>
          <label htmlFor="admin-notice" className="block text-xs font-semibold mb-1.5">
            Aviso da loja (opcional)
          </label>
          <input
            id="admin-notice"
            type="text"
            maxLength={240}
            value={noticeInput}
            onChange={(e) => setNoticeInput(e.target.value)}
            placeholder="Ex: Vendedores verificados garantem compras mais seguras."
            className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg"
          />
        </div>

        {feedback && <p className="text-xs font-semibold text-[#0F5132]">{feedback}</p>}
        {error && <p className="text-xs font-semibold text-red-700">{error}</p>}

        <button
          type="submit"
          disabled={savingSettings}
          className="px-5 py-2.5 text-xs font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] disabled:opacity-60 cursor-pointer"
        >
          {savingSettings ? 'Salvando...' : 'Aplicar configuração na loja'}
        </button>
      </form>

      {/* Accounts Governance */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#121212]">
          Contas Reais Cadastradas ({profiles.length})
        </h2>

        {profiles.length === 0 ? (
          <div className="bg-white border border-[#E5E2DC] rounded-xl p-8 text-sm text-[#5C5A54]">
            Nenhuma conta registrada ainda.
          </div>
        ) : (
          <div className="space-y-3">
            {profiles.map((p) => (
              <div
                key={p.uid}
                className="bg-white border border-[#E5E2DC] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#121212]">
                    {p.username} <span className="font-mono-tabular text-[#5C5A54]">(@{p.handle})</span>
                  </p>
                  <p className="text-xs text-[#5C5A54] font-mono-tabular">
                    {p.websiteDomain} · Confiança {Math.round(p.confidenceScore)}% ·{' '}
                    {p.isSuspended ? 'Suspensa' : 'Ativa'} ·{' '}
                    {p.hasPaidUploadModule ? '100 MB Ativo' : 'Sem 100 MB'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleVerifySeller(p.uid, !p.isVerifiedSeller)}
                    className="px-3 py-1.5 text-xs font-medium border border-[#D8D4CB] rounded-lg hover:bg-[#F8F7F4] cursor-pointer"
                  >
                    {p.isVerifiedSeller ? 'Remover selo' : 'Verificar vendedor'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onTogglePaidModule(p.uid, !p.hasPaidUploadModule)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#D8D4CB] rounded-lg hover:bg-[#F8F7F4] cursor-pointer"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>{p.hasPaidUploadModule ? 'Revogar 100 MB' : 'Liberar 100 MB'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSuspendSeller(p.uid, !p.isSuspended)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                      p.isSuspended
                        ? 'text-[#0F5132] border-emerald-200 hover:bg-emerald-50'
                        : 'text-red-700 border-red-200 hover:bg-red-50'
                    }`}
                  >
                    {p.isSuspended ? 'Reativar conta' : 'Suspender conta'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Product Moderation */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#121212]">
          Moderação de Produtos & Publicações ({products.length})
        </h2>

        {products.length === 0 ? (
          <div className="bg-white border border-[#E5E2DC] rounded-xl p-8 text-sm text-[#5C5A54]">
            Nenhum produto publicado por usuários ainda.
          </div>
        ) : (
          <div className="space-y-3">
            {products.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-[#E5E2DC] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#121212]">{item.title}</p>
                  <p className="text-xs text-[#5C5A54] font-mono-tabular">
                    @{item.sellerHandle} · {formatBrl(item.priceCents)} · Confiança{' '}
                    {Math.round(item.decisionTrustScore)}% · Status: {item.status}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onSetProductStatus(
                        item.id,
                        item.status === 'active' ? 'flagged' : 'active'
                      )
                    }
                    className="px-3 py-1.5 text-xs font-medium border border-[#D8D4CB] rounded-lg hover:bg-[#F8F7F4] cursor-pointer"
                  >
                    {item.status === 'active' ? 'Sinalizar' : 'Aprovar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProduct(item.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remover</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
