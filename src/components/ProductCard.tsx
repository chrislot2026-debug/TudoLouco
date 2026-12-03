import { useState } from 'react';
import { Download, ExternalLink, Plus, User } from 'lucide-react';
import {
  formatBrl,
  formatBytes,
  sanitizeExternalHref,
  type ProductItem,
} from '../utils/marketplaceRules';

const CATEGORY_LABELS: Record<string, string> = {
  baralhos_colecionaveis: 'Baralhos & Colecionáveis',
  eletronicos_audio: 'Eletrônicos & Áudio',
  arquivos_digitais: 'Arquivos Digitais',
  moda_acessorios: 'Moda & Acessórios',
  casa_arte: 'Casa & Arte',
  raridades_bizarro: 'Raridades & Exclusivos',
  outros: 'Diversos',
};

interface ProductCardProps {
  product: ProductItem;
  onAddToCart: (product: ProductItem) => void;
  onOpenSeller?: (sellerUid: string) => void;
}

export function ProductCard({ product, onAddToCart, onOpenSeller }: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const safeExternalUrl = sanitizeExternalHref(product.externalLink);
  const hasDownload = Boolean(product.downloadFileId);

  return (
    <article className="group bg-white border border-[#E5E2DC] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-sm">
      <div className="aspect-[4/3] bg-[#EFECE6] relative overflow-hidden">
        {product.imageUrl && !imgFailed ? (
          <img
            src={product.imageUrl}
            alt={product.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#EFECE6] via-[#E8E4DA] to-[#DED8CA]">
            <svg
              viewBox="0 0 120 80"
              aria-hidden="true"
              className="w-24 h-16 mb-3 text-[#121212]/80"
              fill="none"
            >
              <rect x="18" y="10" width="52" height="62" rx="6" stroke="currentColor" strokeWidth="1.75" />
              <rect x="46" y="8" width="52" height="62" rx="6" fill="#F8F7F4" stroke="currentColor" strokeWidth="1.75" />
              <circle cx="72" cy="39" r="10" stroke="#0F5132" strokeWidth="1.75" />
              <path d="M68 39h8M72 35v8" stroke="#0F5132" strokeWidth="1.5" />
            </svg>
            <span className="font-display text-sm font-medium text-[#121212] line-clamp-2 max-w-[220px]">
              {product.title}
            </span>
          </div>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-[#6B6860]">
            <span>{CATEGORY_LABELS[product.category] || product.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              Confiança {Math.round(product.decisionTrustScore)}%
            </span>
          </div>

          <h3 className="text-base font-semibold text-[#121212] leading-snug">
            {product.title}
          </h3>

          <p className="text-sm text-[#4B4A45] leading-relaxed line-clamp-3">
            {product.description}
          </p>
        </div>

        <div className="space-y-3 pt-3 border-t border-[#EFECE6]">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-mono-tabular text-lg font-semibold text-[#121212]">
              {product.priceCents === 0 ? 'Gratuito' : formatBrl(product.priceCents)}
            </span>

            {product.sellerUid !== 'official_store' && onOpenSeller ? (
              <button
                type="button"
                onClick={() => onOpenSeller(product.sellerUid)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4B4A45] hover:text-[#121212] underline underline-offset-4 cursor-pointer truncate max-w-[180px]"
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">@{product.sellerHandle}</span>
              </button>
            ) : (
              <span className="text-xs text-[#6B6860] truncate">
                @{product.sellerHandle}
              </span>
            )}
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onAddToCart(product)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar à sacola</span>
            </button>

            {(safeExternalUrl || hasDownload) && (
              <div className="flex items-center gap-2">
                {safeExternalUrl && (
                  <a
                    href={safeExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#121212] bg-[#F8F7F4] border border-[#DEDAD2] rounded-lg hover:bg-[#EFECE6] transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Link</span>
                  </a>
                )}

                {hasDownload && (
                  <a
                    href={`/api/files/download/${encodeURIComponent(product.downloadFileId)}`}
                    download={product.downloadFileName || true}
                    aria-label={`Baixar arquivo de ${product.title}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0F5132] rounded-lg hover:bg-[#0B3D25] transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      Download
                      {product.downloadFileSizeBytes > 0
                        ? ` (${formatBytes(product.downloadFileSizeBytes)})`
                        : ''}
                    </span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
