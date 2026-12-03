import { useState } from 'react';
import { ArrowLeft, Globe, Send, ShieldCheck, User } from 'lucide-react';
import {
  sanitizeExternalHref,
  type ProductItem,
  type ProfilePublic,
} from '../utils/marketplaceRules';
import { ProductCard } from './ProductCard';

interface SellerProfileViewProps {
  profile: ProfilePublic | null;
  sellerProducts: ProductItem[];
  currentUid: string | null;
  onBack: () => void;
  onAddToCart: (product: ProductItem) => void;
  onSendPrivateMessage: (recipient: ProfilePublic, body: string) => Promise<void>;
  onRequireAuth: () => void;
}

export function SellerProfileView({
  profile,
  sellerProducts,
  currentUid,
  onBack,
  onAddToCart,
  onSendPrivateMessage,
  onRequireAuth,
}: SellerProfileViewProps) {
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!profile) {
    return (
      <div className="max-w-[1280px] mx-auto px-6 py-12 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#121212] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar à busca</span>
        </button>
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-10 text-center">
          <p className="text-base font-semibold text-[#121212]">Perfil não encontrado</p>
        </div>
      </div>
    );
  }

  const safeSiteUrl = sanitizeExternalHref(profile.websiteDomain);
  const isSelf = currentUid === profile.uid;

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    if (!currentUid) {
      onRequireAuth();
      return;
    }
    const trimmed = messageText.trim();
    if (!trimmed) {
      setErrorMessage('Escreva uma mensagem antes de enviar.');
      return;
    }
    setSending(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await onSendPrivateMessage(profile, trimmed);
      setMessageText('');
      setStatusMessage(`Mensagem privada enviada para @${profile.handle}.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Não foi possível enviar a mensagem privada.'
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#4B4A45] hover:text-[#121212] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Voltar à pesquisa</span>
      </button>

      {/* Profile Header + Private Message Box */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E5E2DC] rounded-xl p-8 flex flex-col sm:flex-row gap-6 items-start">
          <div className="w-24 h-24 rounded-full bg-[#EFECE6] border border-[#E5E2DC] overflow-hidden shrink-0 flex items-center justify-center">
            {profile.photoUrl ? (
              <img
                src={profile.photoUrl}
                alt={`Foto de ${profile.username}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-10 h-10 text-[#5C5A54]" />
            )}
          </div>

          <div className="space-y-3 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#121212]">
                {profile.username}
              </h1>
              {profile.isVerifiedSeller && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F5132]">
                  <ShieldCheck className="w-4 h-4" />
                  Verificado
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C5A54] font-mono-tabular">
              <span>@{profile.handle}</span>
              <span aria-hidden="true">·</span>
              <span>Confiança {Math.round(profile.confidenceScore)}%</span>
              <span aria-hidden="true">·</span>
              <span>{sellerProducts.length} publicação(ões)</span>
            </div>

            {profile.bio && (
              <p className="text-sm text-[#4B4A45] leading-relaxed">{profile.bio}</p>
            )}

            {safeSiteUrl && (
              <a
                href={safeSiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#121212] bg-[#F8F7F4] border border-[#D8D4CB] rounded-lg hover:bg-[#EFECE6] transition-colors"
              >
                <Globe className="w-4 h-4 text-[#0F5132]" />
                <span>Acessar site: {profile.websiteDomain}</span>
              </a>
            )}
          </div>
        </div>

        {/* Private Message Box */}
        <div className="lg:col-span-5 bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#121212]">
              Mandar mensagem privada
            </h2>
            <p className="text-xs text-[#5C5A54]">
              Converse diretamente com @{profile.handle} sobre produtos, entregas ou encomendas.
            </p>
          </div>

          {isSelf ? (
            <p className="text-xs text-[#6B6860] bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg p-3">
              Este é o seu próprio perfil público. Você pode gerenciar suas mensagens na aba Conta.
            </p>
          ) : (
            <form onSubmit={handleSend} className="space-y-3">
              <div>
                <label htmlFor="private-msg-body" className="sr-only">
                  Mensagem privada
                </label>
                <textarea
                  id="private-msg-body"
                  rows={3}
                  maxLength={1500}
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder={`Escreva uma mensagem privada para ${profile.username}...`}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg text-[#121212] placeholder:text-[#7A776E] focus:outline-none focus:border-[#121212]"
                />
              </div>

              {errorMessage && (
                <p className="text-xs text-red-700 font-medium">{errorMessage}</p>
              )}
              {statusMessage && (
                <p className="text-xs text-[#0F5132] font-medium">{statusMessage}</p>
              )}

              <button
                type="submit"
                disabled={sending}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sending ? 'Enviando...' : 'Enviar privado'}</span>
              </button>
            </form>
          )}
        </div>
      </div>

      {/* All Seller Publications */}
      <section className="space-y-6">
        <div className="border-b border-[#E5E2DC] pb-3">
          <h2 className="font-display text-2xl font-semibold text-[#121212]">
            Tudo que {profile.username} já publicou
          </h2>
        </div>

        {sellerProducts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sellerProducts.map((item) => (
              <ProductCard key={item.id} product={item} onAddToCart={onAddToCart} />
            ))}
          </div>
        ) : (
          <div className="bg-white border border-[#E5E2DC] rounded-xl p-10 text-center text-sm text-[#5C5A54]">
            Este usuário ainda não publicou itens na loja.
          </div>
        )}
      </section>
    </div>
  );
}
