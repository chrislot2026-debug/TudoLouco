import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, CheckCircle2, Globe, Lock, ShieldCheck, User } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  isValidHandleFormat,
  normalizeDomainUrl,
  normalizeHandle,
  suggestDomainFromEmail,
  type ProfilePublic,
} from '../utils/marketplaceRules';

interface RegisterViewProps {
  firebaseUser: FirebaseUser | null;
  existingProfile: ProfilePublic | null;
  onGoogleLogin: () => Promise<FirebaseUser>;
  onUploadImage: (file: File) => Promise<string>;
  onCheckHandleAvailable: (handle: string, currentUid: string) => Promise<boolean>;
  onCompleteRegistration: (payload: {
    username: string;
    handle: string;
    websiteDomain: string;
    bio: string;
    password: string;
    photoUrl: string;
  }) => Promise<void>;
  onGoToAccount: () => void;
}

export function RegisterView({
  firebaseUser,
  existingProfile,
  onGoogleLogin,
  onUploadImage,
  onCheckHandleAvailable,
  onCompleteRegistration,
  onGoToAccount,
}: RegisterViewProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [username, setUsername] = useState('');
  const [handleInput, setHandleInput] = useState('');
  const [websiteDomain, setWebsiteDomain] = useState('');
  const [bio, setBio] = useState('');
  const [password, setPassword] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (firebaseUser && !existingProfile) {
      if (!username && firebaseUser.displayName) {
        setUsername(firebaseUser.displayName.slice(0, 60));
      }
      if (!websiteDomain && firebaseUser.email) {
        setWebsiteDomain(suggestDomainFromEmail(firebaseUser.email));
      }
      if (!handleInput && firebaseUser.email) {
        const prefix = firebaseUser.email.split('@')[0] || '';
        const cleaned = normalizeHandle(prefix);
        if (cleaned.length >= 3) setHandleInput(cleaned);
      }
    }
  }, [firebaseUser, existingProfile, username, websiteDomain, handleInput]);

  if (existingProfile) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-12">
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-8 space-y-5 text-center">
          <CheckCircle2 className="w-10 h-10 text-[#0F5132] mx-auto" />
          <h1 className="font-display text-2xl font-semibold text-[#121212]">
            Sua conta já está ativa e visível na busca
          </h1>
          <p className="text-sm text-[#4B4A45]">
            Você está conectado como <strong>{existingProfile.username}</strong> (@
            {existingProfile.handle}) com o domínio <strong>{existingProfile.websiteDomain}</strong>.
          </p>
          <button
            type="button"
            onClick={onGoToAccount}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] transition-colors cursor-pointer"
          >
            <span>Abrir Minha Conta</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  async function handleGoogleClick() {
    setAuthLoading(true);
    setError(null);
    try {
      const user = await onGoogleLogin();
      if (user.email) {
        setWebsiteDomain(suggestDomainFromEmail(user.email));
        if (!handleInput) {
          const suggested = normalizeHandle(user.email.split('@')[0] || '');
          if (suggested.length >= 3) setHandleInput(suggested);
        }
      }
      if (user.displayName && !username) {
        setUsername(user.displayName.slice(0, 60));
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível autenticar com o Google. Verifique se os pop-ups estão liberados.'
      );
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleNextStep(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!firebaseUser) {
      setError('Primeiro entre com sua conta Google para validar seu domínio e segurança.');
      return;
    }

    const cleanName = username.trim();
    const cleanHandle = normalizeHandle(handleInput);
    const domainCheck = normalizeDomainUrl(websiteDomain);

    if (cleanName.length < 2 || cleanName.length > 60) {
      setError('O nome de usuário deve ter entre 2 e 60 caracteres.');
      return;
    }
    if (!isValidHandleFormat(cleanHandle)) {
      setError('O @arroba deve ter entre 3 e 24 caracteres (apenas letras, números e _).');
      return;
    }
    if (!domainCheck.valid) {
      setError('Informe um domínio de site válido (exemplo: minhaloja.com.br).');
      return;
    }
    if (password.length < 6) {
      setError('Crie uma senha de segurança com pelo menos 6 caracteres.');
      return;
    }

    const available = await onCheckHandleAvailable(cleanHandle, firebaseUser.uid);
    if (!available) {
      setError(`O nome @${cleanHandle} já está em uso. Escolha outro @arroba.`);
      return;
    }

    setHandleInput(cleanHandle);
    setWebsiteDomain(domainCheck.domain);
    setStep(2);
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const url = await onUploadImage(file);
      setPhotoUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar foto de perfil.');
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleFinish() {
    if (!firebaseUser) return;
    setSubmitting(true);
    setError(null);
    try {
      await onCompleteRegistration({
        username: username.trim(),
        handle: normalizeHandle(handleInput),
        websiteDomain: normalizeDomainUrl(websiteDomain).domain,
        bio: bio.trim(),
        password,
        photoUrl,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar conta.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-10 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-medium text-[#6B6860] font-mono-tabular">
          Etapa {step} de 2
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#121212]">
          {step === 1 ? 'Criar conta de vendedor seguro' : 'Escolher foto de perfil'}
        </h1>
        <p className="text-sm text-[#5C5A54]">
          {step === 1
            ? 'Entre com o Google para vincular o domínio do seu site e defina seu nome, @arroba e senha.'
            : 'Adicione sua foto real de perfil. Assim que finalizar, sua conta será exibida imediatamente na aba de busca.'}
        </p>
      </div>

      {step === 1 ? (
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 sm:p-8 space-y-6">
          {/* Google Sign-In Box */}
          <div className="p-5 bg-[#F8F7F4] border border-[#E5E2DC] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5132]">
                <ShieldCheck className="w-4 h-4" />
                <span>Verificação Google & Domínio</span>
              </div>
              <p className="text-sm font-medium text-[#121212]">
                {firebaseUser
                  ? `Conectado: ${firebaseUser.email}`
                  : 'Conecte sua conta Google para adicionar seu domínio automaticamente'}
              </p>
            </div>

            {!firebaseUser ? (
              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleClick}
                className="px-4 py-2.5 text-xs font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {authLoading ? 'Conectando...' : 'Entrar com Google'}
              </button>
            ) : (
              <span className="text-xs font-semibold text-[#0F5132] whitespace-nowrap shrink-0">
                Google verificado
              </span>
            )}
          </div>

          <form onSubmit={handleNextStep} className="space-y-5">
            <div>
              <label
                htmlFor="reg-domain"
                className="block text-xs font-semibold text-[#121212] mb-1.5"
              >
                Domínio do seu site (adicionado após login Google)
              </label>
              <div className="relative">
                <Globe className="w-4 h-4 text-[#6B6860] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-domain"
                  type="text"
                  required
                  value={websiteDomain}
                  onChange={(e) => setWebsiteDomain(e.target.value)}
                  placeholder="exemplo: minhaloja.com.br"
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#121212]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="reg-username"
                  className="block text-xs font-semibold text-[#121212] mb-1.5"
                >
                  Nome de usuário
                </label>
                <input
                  id="reg-username"
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Seu nome na loja"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#121212]"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-handle"
                  className="block text-xs font-semibold text-[#121212] mb-1.5"
                >
                  Nome de arroba (@)
                </label>
                <input
                  id="reg-handle"
                  type="text"
                  required
                  value={handleInput}
                  onChange={(e) => setHandleInput(e.target.value)}
                  placeholder="@seu_arroba"
                  className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#121212]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="block text-xs font-semibold text-[#121212] mb-1.5"
              >
                Senha da conta (protegida no servidor)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6B6860] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={6}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo de 6 caracteres"
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#121212]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-bio"
                className="block text-xs font-semibold text-[#121212] mb-1.5"
              >
                Apresentação da sua loja (opcional)
              </label>
              <textarea
                id="reg-bio"
                rows={2}
                maxLength={300}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Descreva o que você vende ou publica..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#121212]"
              />
            </div>

            {error && <p className="text-xs font-medium text-red-700">{error}</p>}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 text-sm font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] transition-colors cursor-pointer"
            >
              <span>Continuar para foto de perfil</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="w-28 h-28 rounded-full bg-[#EFECE6] border border-[#E5E2DC] overflow-hidden shrink-0 flex items-center justify-center">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={`Prévia de perfil de ${username}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-12 h-12 text-[#5C5A54]" />
              )}
            </div>

            <div className="space-y-3 flex-1">
              <div>
                <h2 className="text-lg font-semibold text-[#121212]">{username}</h2>
                <p className="text-xs font-mono-tabular text-[#5C5A54]">
                  @{normalizeHandle(handleInput)} · {websiteDomain}
                </p>
              </div>

              <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#121212] bg-[#F8F7F4] border border-[#D8D4CB] rounded-lg hover:bg-[#EFECE6] transition-colors cursor-pointer">
                <Camera className="w-4 h-4" />
                <span>{uploadingPhoto ? 'Enviando foto...' : 'Escolher foto de perfil'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>

              {firebaseUser?.photoURL && !photoUrl && (
                <button
                  type="button"
                  onClick={() => setPhotoUrl(firebaseUser.photoURL || '')}
                  className="block text-xs font-medium text-[#0F5132] underline underline-offset-4 cursor-pointer"
                >
                  Usar foto atual da conta Google
                </button>
              )}
            </div>
          </div>

          {error && <p className="text-xs font-medium text-red-700">{error}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFECE6]">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#4B4A45] hover:text-[#121212] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar</span>
            </button>

            <button
              type="button"
              disabled={submitting || uploadingPhoto}
              onClick={handleFinish}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0F5132] rounded-lg hover:bg-[#0B3D25] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <span>
                {submitting
                  ? 'Validando e publicando conta...'
                  : 'Finalizar e exibir minha conta'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
