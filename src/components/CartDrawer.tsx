import { useState } from 'react';
import { CheckCircle2, Minus, Plus, Trash2, X } from 'lucide-react';
import { formatBrl, type ProductItem } from '../utils/marketplaceRules';

export interface CartEntry {
  product: ProductItem;
  quantity: number;
}

interface CartDrawerProps {
  open: boolean;
  items: CartEntry[];
  isSignedIn: boolean;
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onCheckout: () => Promise<string>;
  onRequireAuth: () => void;
}

export function CartDrawer({
  open,
  items,
  isSignedIn,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
  onRequireAuth,
}: CartDrawerProps) {
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const subtotalCents = items.reduce(
    (sum, entry) => sum + entry.product.priceCents * entry.quantity,
    0
  );

  async function handleConfirmOrder() {
    if (!isSignedIn) {
      onClose();
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const orderId = await onCheckout();
      setConfirmedOrderId(orderId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao finalizar pedido.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-label="Sacola de compras"
    >
      <div className="w-full max-w-md bg-white h-full flex flex-col justify-between border-l border-[#E5E2DC]">
        <div className="px-6 py-4 border-b border-[#E5E2DC] flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#121212]">
            Sua Sacola
          </h2>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrderId(null);
              onClose();
            }}
            aria-label="Fechar sacola"
            className="p-2 text-[#5C5A54] hover:text-[#121212] rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {confirmedOrderId ? (
            <div className="bg-[#F8F7F4] border border-[#E5E2DC] rounded-xl p-6 space-y-3 text-center">
              <CheckCircle2 className="w-10 h-10 text-[#0F5132] mx-auto" />
              <h3 className="text-base font-semibold text-[#121212]">
                Pedido #{confirmedOrderId.slice(0, 8).toUpperCase()} confirmado
              </h3>
              <p className="text-sm text-[#4B4A45]">
                Seu pedido foi registrado com segurança na sua conta.
              </p>
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <p className="text-sm font-medium text-[#121212]">Sua sacola está vazia</p>
              <p className="text-xs text-[#5C5A54]">
                Adicione produtos, baralhos ou itens digitais da vitrine.
              </p>
            </div>
          ) : (
            items.map(({ product, quantity }) => (
              <div
                key={product.id}
                className="border border-[#E5E2DC] rounded-xl p-4 flex gap-3 items-start"
              >
                <div className="flex-1 min-w-0 space-y-1">
                  <p className="text-sm font-semibold text-[#121212] truncate">
                    {product.title}
                  </p>
                  <p className="text-xs text-[#6B6860]">@{product.sellerHandle}</p>
                  <p className="text-sm font-mono-tabular font-semibold text-[#121212]">
                    {formatBrl(product.priceCents * quantity)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label={`Diminuir quantidade de ${product.title}`}
                    onClick={() => onUpdateQty(product.id, -1)}
                    className="p-1.5 border border-[#E5E2DC] rounded-md hover:bg-[#F8F7F4] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-6 text-center text-xs font-mono-tabular">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label={`Aumentar quantidade de ${product.title}`}
                    onClick={() => onUpdateQty(product.id, 1)}
                    className="p-1.5 border border-[#E5E2DC] rounded-md hover:bg-[#F8F7F4] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remover ${product.title}`}
                    onClick={() => onRemoveItem(product.id)}
                    className="p-1.5 text-[#5C5A54] hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && !confirmedOrderId && (
          <div className="p-6 border-t border-[#E5E2DC] space-y-4 bg-[#F8F7F4]">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#4B4A45]">Subtotal</span>
              <span className="font-mono-tabular text-lg font-semibold text-[#121212]">
                {formatBrl(subtotalCents)}
              </span>
            </div>

            {error && <p className="text-xs text-red-700 font-medium">{error}</p>}

            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirmOrder}
              className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2A2A28] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting
                ? 'Confirmando pedido...'
                : isSignedIn
                  ? 'Confirmar compra'
                  : 'Entrar com Google para comprar'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
