import { ShoppingBag } from 'lucide-react';

export type AppView = 'home' | 'search' | 'publish' | 'register' | 'account' | 'admin' | 'profile';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  cartCount: number;
  onOpenCart: () => void;
  isSignedIn: boolean;
  isAdmin: boolean;
}

export function Header({
  activeView,
  onNavigate,
  cartCount,
  onOpenCart,
  isSignedIn,
  isAdmin,
}: HeaderProps) {
  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'home', label: 'Loja' },
    { id: 'search', label: 'Buscar' },
    { id: 'publish', label: 'Publicar' },
    ...(isSignedIn
      ? [{ id: 'account' as AppView, label: 'Conta' }]
      : [{ id: 'register' as AppView, label: 'Cadastro' }]),
    ...(isAdmin
      ? [{ id: 'admin' as AppView, label: 'Admin' }]
      : isSignedIn
        ? [{ id: 'register' as AppView, label: 'Perfil' }]
        : [{ id: 'account' as AppView, label: 'Conta' }]),
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#F8F7F4]/95 backdrop-blur-sm border-b border-[#E5E2DC]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#121212] whitespace-nowrap shrink-0 cursor-pointer"
        >
          TudoLouco
        </button>

        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-6"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#121212] border-b-2 border-[#121212]'
                    : 'text-[#5C5A54] hover:text-[#121212]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Abrir sacola com ${cartCount} itens`}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-[#121212] rounded-lg hover:bg-[#2B2B29] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Sacola</span>
            <span className="font-mono-tabular">({cartCount})</span>
          </button>
        </div>
      </div>

      <nav
        aria-label="Navegação mobile"
        className="md:hidden border-t border-[#E5E2DC] px-2 h-10 flex items-center justify-around"
      >
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={`mobile-${item.id}`}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#121212] underline underline-offset-4 decoration-2'
                  : 'text-[#5C5A54]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
