import { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Globe,
  LogOut,
  MessageSquare,
  Package,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  formatBrl,
  formatBytes,
  normalizeDomainUrl,
  normalizeHandle,
  sanitizeExternalHref,
  type PrivateMessage,
  type ProductItem,
  type ProfilePublic,
} from '../utils/marketplaceRules';

export interface CartOrderRecord {
  id: string;
  itemsSummary: string;
  itemCount: number;
  totalCents: number;
  status: string;
}

type AccountSubTab = 'profile' | 'messages' | 'publications' | 'module100' | 'orders';

interface AccountViewProps {
  firebaseUser: FirebaseUser | null;
  profile: ProfilePublic | null;
  myProducts: ProductItem[];
  messages: PrivateMessage[];
  orders: CartOrderRecord[];
  isAdmin: boolean;
  onRequireRegister: () => void;
  onUpdateProfile: (updates: {
    username: string;
    handle: string;
    websiteDomain: string;
    bio: string;
    photoUrl: string;
  }) => Promise<void>;
  onUploadImage: (file: File) => Promise<string>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onMarkMessageRead: (messageId: string) => Promise<void>;
  onReplyMessage: (recipientUid: string, recipientName: string, recipientHandle: string, body: string) => Promise<void>;
  onActivatePaidModule: (payerName: string, paymentMethod: string) => Promise<void>;
  onOpenPublicProfile: (uid: string) => void;
  onOpenPublish: () => void;
  onOpenAdmin: () => void;
  onSignOut: () => Promise<void>;
}

export function AccountView({
  firebaseUser,
  profile,
  myProducts,
  messages,
  orders,
  isAdmin,
  onRequireRegister,
  onUpdateProfile,
  onUploadImage,
  onDeleteProduct,
  onMarkMessageRead,
  onReplyMessage,
  onActivatePaidModule,
  onOpenPublicProfile,
  onOpenPublish,
  onOpenAdmin,
  onSignOut,
}: AccountViewProps) {
  const [subTab, setSubTab] = useState<AccountSubTab>('profile');
  const [username, setUsername] = useState(profile?.username || '');
  const [handle, setHandle] = useState(profile?.handle || '');
  const [websiteDomain, setWebsiteDomain] = useState(profile?.websiteDomain || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [photoUrl, setPhotoUrl] = useState(profile?.photoUrl || '');

  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [replyTextByMsg, setReplyTextByMsg] = useState<Record<string, string>>({});
  const [payerName, setPayerName] = useState(profile?.username || '');
  const [paymentMethod, setPaymentMethod] = useState('PIX Instantâneo');
  const [activating, setActivating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!firebaseUser || !profile) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-12">
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-8 space-y-5 text-center">
          <User className="w-10 h-10 text-[#5C5A54] mx-auto" />
          <h1 className="font-display text-2xl font-semibold text-[#121212]">
            Acesse sua conta TudoLouco
          </h1>
          <p className="text-sm text-[#4B4A45]">
            Faça login via Google e conclua seu perfil para gerenciar publicações, receber mensagens
            privadas, configurar seu site e ativar o módulo de 100 MB.
          </p>
          <button
            type="button"
            onClick={onRequireRegister}
            className="px-6 py-3 text-sm font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] transition-colors cursor-pointer"
          >
            Entrar e criar conta
          </button>
        </div>
      </div>
    );
  }

  const unreadCount = messages.filter(
    (m) => m.recipientUid === profile.uid && !m.read
  ).length;
  const safeSiteHref = sanitizeExternalHref(profile.websiteDomain);

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const url = await onUploadImage(file);
      setPhotoUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar foto.');
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setError(null);
    setFeedback(null);
    try {
      const domainCheck = normalizeDomainUrl(websiteDomain);
      if (!domainCheck.valid) {
        throw new Error('Domínio de site inválido.');
      }
      await onUpdateProfile({
        username: username.trim(),
        handle: normalizeHandle(handle),
        websiteDomain: domainCheck.domain,
        bio: bio.trim(),
        photoUrl,
      });
      setFeedback('Perfil atualizado e sincronizado na busca.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar o perfil.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePayModule(e: React.FormEvent) {
    e.preventDefault();
    setActivating(true);
    setError(null);
    setFeedback(null);
    try {
      await onActivatePaidModule(payerName.trim() || profile!.username, paymentMethod);
      setFeedback('Módulo pago de 100 MB liberado com sucesso!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro na ativação do módulo.');
    } finally {
      setActivating(false);
    }
  }

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-8">
      {/* Top Profile Banner */}
      <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 rounded-full bg-[#EFECE6] border border-[#E5E2DC] overflow-hidden shrink-0 flex items-center justify-center">
            {profile.photoUrl ? (
              <img
                src={profile.photoUrl}
                alt={profile.username}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-8 h-8 text-[#5C5A54]" />
            )}
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-semibold text-[#121212]">
                {profile.username}
              </h1>
              {profile.isVerifiedSeller && (
                <ShieldCheck aria-label="Verificado" className="w-4 h-4 text-[#0F5132]" />
              )}
            </div>
            <p className="text-xs font-mono-tabular text-[#5C5A54]">
              @{profile.handle} · Confiança {Math.round(profile.confidenceScore)}% ·{' '}
              {profile.hasPaidUploadModule ? 'Módulo 100 MB ativo' : 'Plano básico'}
            </p>
            {safeSiteHref && (
              <a
                href={safeSiteHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5132] hover:underline"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{profile.websiteDomain}</span>
              </a>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenPublicProfile(profile.uid)}
            className="px-4 py-2 text-xs font-semibold text-[#121212] bg-[#F8F7F4] border border-[#D8D4CB] rounded-lg hover:bg-[#EFECE6] cursor-pointer"
          >
            Ver perfil público
          </button>
          <button
            type="button"
            onClick={onOpenPublish}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] cursor-pointer"
          >
            Nova publicação
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F5132] rounded-lg hover:bg-[#0B3D25] cursor-pointer"
            >
              Painel Admin
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#5C5A54] hover:text-red-700 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </div>

      {/* Multi-Function Sub-tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-[#EFECE6] rounded-lg w-fit">
        {(
          [
            { id: 'profile', label: 'Perfil & Foto' },
            {
              id: 'messages',
              label: unreadCount > 0 ? `Privado (${unreadCount})` : 'Privado',
            },
            { id: 'publications', label: `Publicações (${myProducts.length})` },
            { id: 'module100', label: 'Módulo 100 MB' },
            { id: 'orders', label: `Pedidos (${orders.length})` },
          ] as Array<{ id: AccountSubTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setSubTab(tab.id);
              setFeedback(null);
              setError(null);
            }}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subTab === tab.id
                ? 'bg-white text-[#121212] shadow-sm'
                : 'text-[#5C5A54] hover:text-[#121212]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {feedback && <p className="text-xs font-semibold text-[#0F5132]">{feedback}</p>}
      {error && <p className="text-xs font-semibold text-red-700">{error}</p>}

      {subTab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-[#E5E2DC] rounded-xl p-6 sm:p-8 max-w-2xl space-y-5"
        >
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#121212] bg-[#F8F7F4] border border-[#D8D4CB] rounded-lg hover:bg-[#EFECE6] cursor-pointer">
              <Camera className="w-4 h-4" />
              <span>{uploadingPhoto ? 'Enviando...' : 'Alterar foto de perfil'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handlePhotoChange}
                className="sr-only"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="acc-name" className="block text-xs font-semibold mb-1.5">
                Nome de usuário
              </label>
              <input
                id="acc-name"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="acc-handle" className="block text-xs font-semibold mb-1.5">
                @arroba
              </label>
              <input
                id="acc-handle"
                type="text"
                required
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg"
              />
            </div>
          </div>

          <div>
            <label htmlFor="acc-domain" className="block text-xs font-semibold mb-1.5">
              Domínio do site
            </label>
            <input
              id="acc-domain"
              type="text"
              required
              value={websiteDomain}
              onChange={(e) => setWebsiteDomain(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg"
            />
          </div>

          <div>
            <label htmlFor="acc-bio" className="block text-xs font-semibold mb-1.5">
              Bio
            </label>
            <textarea
              id="acc-bio"
              rows={3}
              maxLength={300}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] disabled:opacity-60 cursor-pointer"
          >
            {savingProfile ? 'Salvando...' : 'Salvar alterações'}
          </button>
        </form>
      )}

      {subTab === 'messages' && (
        <div className="space-y-4">
          {messages.length === 0 ? (
            <div className="bg-white border border-[#E5E2DC] rounded-xl p-10 text-center space-y-2">
              <MessageSquare className="w-8 h-8 text-[#6B6860] mx-auto" />
              <p className="text-sm font-semibold text-[#121212]">Nenhuma mensagem privada</p>
              <p className="text-xs text-[#5C5A54]">
                Busque uma conta na aba Buscar Terceiro para iniciar uma conversa privada.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isIncoming = msg.recipientUid === profile.uid;
              const counterpartyUid = isIncoming ? msg.senderUid : msg.recipientUid;
              const counterpartyName = isIncoming ? msg.senderName : msg.recipientName;
              const counterpartyHandle = isIncoming ? msg.senderHandle : msg.recipientHandle;

              return (
                <div
                  key={msg.id}
                  className="bg-white border border-[#E5E2DC] rounded-xl p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-[#5C5A54]">
                      <span className="font-semibold text-[#121212]">
                        {isIncoming ? `De ${msg.senderName}` : `Para ${msg.recipientName}`}
                      </span>{' '}
                      <span className="font-mono-tabular">(@{counterpartyHandle})</span>
                      {isIncoming && !msg.read && (
                        <>
                          {' · '}
                          <span className="text-[#0F5132] font-semibold">Nova</span>
                        </>
                      )}
                    </div>
                    {isIncoming && !msg.read && (
                      <button
                        type="button"
                        onClick={() => onMarkMessageRead(msg.id)}
                        className="text-xs font-medium text-[#0F5132] underline cursor-pointer"
                      >
                        Marcar como lida
                      </button>
                    )}
                  </div>

                  <p className="text-sm text-[#121212]">{msg.body}</p>

                  {isIncoming && (
                    <div className="flex gap-2 pt-2">
                      <input
                        type="text"
                        aria-label={`Responder para ${counterpartyName}`}
                        value={replyTextByMsg[msg.id] || ''}
                        onChange={(e) =>
                          setReplyTextByMsg((prev) => ({ ...prev, [msg.id]: e.target.value }))
                        }
                        placeholder={`Responder em privado para @${counterpartyHandle}...`}
                        className="flex-1 px-3 py-2 text-xs bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const text = (replyTextByMsg[msg.id] || '').trim();
                          if (!text) return;
                          await onReplyMessage(
                            counterpartyUid,
                            counterpartyName,
                            counterpartyHandle,
                            text
                          );
                          setReplyTextByMsg((prev) => ({ ...prev, [msg.id]: '' }));
                          setFeedback('Resposta enviada!');
                        }}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] cursor-pointer"
                      >
                        Responder
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {subTab === 'publications' && (
        <div className="space-y-4">
          {myProducts.length === 0 ? (
            <div className="bg-white border border-[#E5E2DC] rounded-xl p-10 text-center space-y-3">
              <Package className="w-8 h-8 text-[#6B6860] mx-auto" />
              <p className="text-sm font-semibold text-[#121212]">Você ainda não publicou nada</p>
              <button
                type="button"
                onClick={onOpenPublish}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#121212] rounded-lg cursor-pointer"
              >
                Criar primeira publicação
              </button>
            </div>
          ) : (
            myProducts.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-[#E5E2DC] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-[#121212]">{item.title}</h3>
                  <p className="text-xs text-[#5C5A54] font-mono-tabular">
                    {formatBrl(item.priceCents)} · Confiança {Math.round(item.decisionTrustScore)}% ·{' '}
                    {item.downloadFileId
                      ? `Download: ${item.downloadFileName} (${formatBytes(item.downloadFileSizeBytes)})`
                      : 'Sem arquivo anexo'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.externalLink && (
                    <a
                      href={sanitizeExternalHref(item.externalLink)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#E5E2DC] rounded-lg hover:bg-[#F8F7F4]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Link</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteProduct(item.id)}
                    aria-label={`Excluir ${item.title}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Excluir</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'module100' && (
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 sm:p-8 max-w-xl space-y-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#121212]">
            <CreditCard className="w-4 h-4 text-[#0F5132]" />
            <span>Módulo Pago de Envio de Arquivos (Limite 100 MB)</span>
          </div>

          {profile.hasPaidUploadModule ? (
            <div className="p-4 bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg space-y-1">
              <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F5132]">
                <CheckCircle2 className="w-4 h-4" />
                Módulo ativo na sua conta
              </p>
              <p className="text-xs text-[#4B4A45]">
                Você já pode subir arquivos de até 100 MB na aba Publicar para download automático.
              </p>
            </div>
          ) : (
            <form onSubmit={handlePayModule} className="space-y-4">
              <p className="text-sm text-[#4B4A45]">
                Libere o envio de arquivos de até <strong>100 MB</strong> nas suas publicações com
                download direto automático por <strong className="font-mono-tabular">R$ 29,90</strong>.
              </p>
              <input
                type="text"
                required
                aria-label="Nome do pagador"
                value={payerName}
                onChange={(e) => setPayerName(e.target.value)}
                placeholder="Nome completo do pagador"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg"
              />
              <select
                aria-label="Método de pagamento"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg"
              >
                <option value="PIX Instantâneo">PIX Instantâneo</option>
                <option value="Cartão de Crédito">Cartão de Crédito</option>
              </select>
              <button
                type="submit"
                disabled={activating}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] disabled:opacity-60 cursor-pointer"
              >
                {activating ? 'Processando...' : 'Pagar R$ 29,90 e ativar módulo'}
              </button>
            </form>
          )}
        </div>
      )}

      {subTab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white border border-[#E5E2DC] rounded-xl p-10 text-center text-sm text-[#5C5A54]">
              Você ainda não realizou compras na loja.
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="bg-white border border-[#E5E2DC] rounded-xl p-5 flex items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#121212]">
                    Pedido #{order.id.slice(0, 8).toUpperCase()}
                  </p>
                  <p className="text-xs text-[#5C5A54]">{order.itemsSummary}</p>
                </div>
                <span className="font-mono-tabular text-sm font-semibold text-[#121212]">
                  {formatBrl(order.totalCents)}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
