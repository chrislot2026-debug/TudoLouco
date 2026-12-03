import { useState } from 'react';
import { CheckCircle2, FileUp, Image as ImageIcon, Lock, ShieldCheck } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  formatBytes,
  MAX_UPLOAD_BYTES,
  sanitizeExternalHref,
  validateUploadFileSize,
  type ProfilePublic,
} from '../utils/marketplaceRules';

interface PublishViewProps {
  firebaseUser: FirebaseUser | null;
  profile: ProfilePublic | null;
  onRequireRegister: () => void;
  onUploadImage: (file: File) => Promise<string>;
  onUploadPaidFile: (file: File) => Promise<{ fileId: string; fileName: string; sizeBytes: number }>;
  onActivatePaidModule: (payerName: string, paymentMethod: string) => Promise<void>;
  onPublishProduct: (payload: {
    title: string;
    description: string;
    priceCents: number;
    imageUrl: string;
    externalLink: string;
    downloadFileId: string;
    downloadFileName: string;
    downloadFileSizeBytes: number;
  }) => Promise<void>;
}

export function PublishView({
  firebaseUser,
  profile,
  onRequireRegister,
  onUploadImage,
  onUploadPaidFile,
  onActivatePaidModule,
  onPublishProduct,
}: PublishViewProps) {
  const [title, setTitle] = useState('');
  const [priceReais, setPriceReais] = useState('');
  const [description, setDescription] = useState('');
  const [externalLink, setExternalLink] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);

  const [downloadFileId, setDownloadFileId] = useState('');
  const [downloadFileName, setDownloadFileName] = useState('');
  const [downloadFileSizeBytes, setDownloadFileSizeBytes] = useState(0);
  const [uploadingFile, setUploadingFile] = useState(false);

  const [payerName, setPayerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('PIX Instantâneo');
  const [activatingModule, setActivatingModule] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!firebaseUser || !profile) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-12">
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-8 space-y-5 text-center">
          <ShieldCheck className="w-10 h-10 text-[#0F5132] mx-auto" />
          <h1 className="font-display text-2xl font-semibold text-[#121212]">
            Verifique sua conta para publicar com confiança
          </h1>
          <p className="text-sm text-[#4B4A45] leading-relaxed">
            Para manter a loja segura para vendedores e compradores, conclua seu cadastro com Google,
            domínio do site e foto de perfil antes de colocar produtos, baralhos ou arquivos à venda.
          </p>
          <button
            type="button"
            onClick={onRequireRegister}
            className="px-6 py-3 text-sm font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] transition-colors cursor-pointer"
          >
            Ir para Cadastro
          </button>
        </div>
      </div>
    );
  }

  async function handleImagePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setError(null);
    try {
      const url = await onUploadImage(file);
      setImageUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao enviar imagem.');
    } finally {
      setUploadingImg(false);
    }
  }

  async function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const sizeCheck = validateUploadFileSize(file.size);
    if (!sizeCheck.valid) {
      setError(sizeCheck.error || 'Arquivo inválido.');
      return;
    }
    setUploadingFile(true);
    setError(null);
    try {
      const uploaded = await onUploadPaidFile(file);
      setDownloadFileId(uploaded.fileId);
      setDownloadFileName(uploaded.fileName);
      setDownloadFileSizeBytes(uploaded.sizeBytes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar arquivo para download.');
    } finally {
      setUploadingFile(false);
    }
  }

  async function handleUnlockModule(e: React.FormEvent) {
    e.preventDefault();
    if (payerName.trim().length < 2) {
      setError('Informe seu nome completo para ativar o módulo pago de 100 MB.');
      return;
    }
    setActivatingModule(true);
    setError(null);
    try {
      await onActivatePaidModule(payerName.trim(), paymentMethod);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao ativar módulo pago.');
    } finally {
      setActivatingModule(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (title.trim().length < 2) {
      setError('Digite um título com pelo menos 2 caracteres.');
      return;
    }
    if (description.trim().length < 4) {
      setError('Escreva uma descrição com pelo menos 4 caracteres.');
      return;
    }

    const numericPrice = Number(priceReais.replace(',', '.')) || 0;
    if (numericPrice < 0) {
      setError('O preço não pode ser negativo.');
      return;
    }
    const priceCents = Math.round(numericPrice * 100);

    let safeLink = '';
    if (externalLink.trim()) {
      safeLink = sanitizeExternalHref(externalLink.trim());
      if (!safeLink) {
        setError('Informe um link externo válido (ex: https://seusite.com/item).');
        return;
      }
    }

    setSubmitting(true);
    try {
      await onPublishProduct({
        title: title.trim(),
        description: description.trim(),
        priceCents,
        imageUrl: imageUrl.trim(),
        externalLink: safeLink,
        downloadFileId,
        downloadFileName,
        downloadFileSizeBytes,
      });
      setTitle('');
      setPriceReais('');
      setDescription('');
      setExternalLink('');
      setImageUrl('');
      setDownloadFileId('');
      setDownloadFileName('');
      setDownloadFileSizeBytes(0);
      setSuccessMsg('Publicação validada e publicada na loja com sucesso!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao publicar na loja.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-10 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-medium text-[#0F5132] inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4" />
          <span>Publicando como {profile.username} (@{profile.handle})</span>
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#121212]">
          Publicar Produto, Baralho ou Arquivo
        </h1>
        <p className="text-sm text-[#5C5A54]">
          Escolha a foto, descreva o item, adicione um link de descrição e, se tiver o módulo pago,
          anexe um arquivo de até 100 MB para download direto.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E5E2DC] rounded-xl p-6 sm:p-8 space-y-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="pub-title" className="block text-xs font-semibold text-[#121212] mb-1.5">
              Título do produto ou baralho
            </label>
            <input
              id="pub-title"
              type="text"
              required
              minLength={2}
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Baralho Colecionador Edição Especial"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#121212]"
            />
          </div>

          <div>
            <label htmlFor="pub-price" className="block text-xs font-semibold text-[#121212] mb-1.5">
              Valor (R$)
            </label>
            <input
              id="pub-price"
              type="text"
              inputMode="decimal"
              value={priceReais}
              onChange={(e) => setPriceReais(e.target.value)}
              placeholder="0,00 ou 2500,00"
              className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#121212]"
            />
          </div>
        </div>

        {/* Image Picker */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#121212]">
            Foto do baralho / Imagem do produto
          </span>
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#121212] bg-[#F8F7F4] border border-[#D8D4CB] rounded-lg hover:bg-[#EFECE6] transition-colors cursor-pointer shrink-0">
              <ImageIcon className="w-4 h-4" />
              <span>{uploadingImg ? 'Enviando imagem...' : 'Selecionar imagem'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleImagePick}
                className="sr-only"
              />
            </label>
            <input
              type="url"
              aria-label="Ou cole a URL da imagem"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="Ou cole o endereço https:// da imagem..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#121212]"
            />
          </div>
          {imageUrl && (
            <div className="mt-2 w-48 aspect-[4/3] rounded-lg overflow-hidden border border-[#E5E2DC] bg-[#EFECE6]">
              <img
                src={imageUrl}
                alt="Prévia do item"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </div>

        <div>
          <label htmlFor="pub-desc" className="block text-xs font-semibold text-[#121212] mb-1.5">
            Descrição detalhada
          </label>
          <textarea
            id="pub-desc"
            rows={4}
            required
            minLength={4}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descreva os detalhes, estado de conservação, especificações ou conteúdo do download..."
            className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#121212]"
          />
        </div>

        <div>
          <label htmlFor="pub-link" className="block text-xs font-semibold text-[#121212] mb-1.5">
            Link de descrição (opcional)
          </label>
          <input
            id="pub-link"
            type="text"
            value={externalLink}
            onChange={(e) => setExternalLink(e.target.value)}
            placeholder="https://seusite.com.br/detalhes"
            className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg focus:outline-none focus:border-[#121212]"
          />
        </div>

        {/* Paid 100 MB File Upload Module */}
        <div className="border border-[#E5E2DC] rounded-xl p-5 bg-[#F8F7F4] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold text-[#121212]">
                Arquivo para download automático (até {formatBytes(MAX_UPLOAD_BYTES)})
              </h2>
              <p className="text-xs text-[#5C5A54]">
                Módulo pago exclusivo: quem clicar no link da loja baixa o arquivo automaticamente.
              </p>
            </div>
            {profile.hasPaidUploadModule ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F5132]">
                <CheckCircle2 className="w-4 h-4" />
                Módulo 100 MB ativo
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B45309]">
                <Lock className="w-4 h-4" />
                Módulo pago bloqueado
              </span>
            )}
          </div>

          {profile.hasPaidUploadModule ? (
            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F5132] rounded-lg hover:bg-[#0B3D25] transition-colors cursor-pointer">
                <FileUp className="w-4 h-4" />
                <span>
                  {uploadingFile
                    ? 'Enviando arquivo...'
                    : 'Subir arquivo para download (máx. 100 MB)'}
                </span>
                <input type="file" onChange={handleFilePick} className="sr-only" />
              </label>
              {downloadFileName && (
                <p className="text-xs font-mono-tabular text-[#121212]">
                  Arquivo anexado: {downloadFileName} ({formatBytes(downloadFileSizeBytes)})
                </p>
              )}
            </div>
          ) : (
            <div className="bg-white border border-[#E5E2DC] rounded-lg p-4 space-y-3">
              <p className="text-xs text-[#4B4A45]">
                Para liberar o envio de arquivos de até 100 MB, ative o módulo pago por{' '}
                <strong className="font-mono-tabular">R$ 29,90</strong> (pagamento único).
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  aria-label="Nome do pagador"
                  value={payerName}
                  onChange={(e) => setPayerName(e.target.value)}
                  placeholder="Nome completo do pagador"
                  className="px-3 py-2 text-xs bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg"
                />
                <select
                  aria-label="Forma de pagamento"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="px-3 py-2 text-xs bg-[#F8F7F4] border border-[#E5E2DC] rounded-lg"
                >
                  <option value="PIX Instantâneo">PIX Instantâneo</option>
                  <option value="Cartão de Crédito">Cartão de Crédito</option>
                </select>
              </div>
              <button
                type="button"
                disabled={activatingModule}
                onClick={handleUnlockModule}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] disabled:opacity-60 cursor-pointer"
              >
                {activatingModule ? 'Confirmando pagamento...' : 'Pagar R$ 29,90 e liberar 100 MB'}
              </button>
            </div>
          )}
        </div>

        {error && <p className="text-xs font-medium text-red-700">{error}</p>}
        {successMsg && <p className="text-xs font-medium text-[#0F5132]">{successMsg}</p>}

        <button
          type="submit"
          disabled={submitting || uploadingImg || uploadingFile}
          className="w-full py-3 px-6 text-sm font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] disabled:opacity-60 transition-colors cursor-pointer"
        >
          {submitting ? 'Analisando confiança e publicando...' : 'Publicar na loja'}
        </button>
      </form>
    </div>
  );
}
