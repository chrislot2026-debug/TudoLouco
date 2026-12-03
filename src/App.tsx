import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from './firebase';
import { OFFICIAL_STORE_ITEMS } from './data/officialCatalog';
import {
  ROOT_ADMIN_EMAIL,
  type PrivateMessage,
  type ProductItem,
  type ProfilePublic,
  type SearchTabMode,
} from './utils/marketplaceRules';
import { Header, type AppView } from './components/Header';
import { StoreHome } from './components/StoreHome';
import { SearchView } from './components/SearchView';
import { SellerProfileView } from './components/SellerProfileView';
import { RegisterView } from './components/RegisterView';
import { PublishView } from './components/PublishView';
import { AccountView, type CartOrderRecord } from './components/AccountView';
import { AdminView } from './components/AdminView';
import { CartDrawer, type CartEntry } from './components/CartDrawer';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [selectedSellerUid, setSelectedSellerUid] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [profiles, setProfiles] = useState<ProfilePublic[]>([]);
  const [userProducts, setUserProducts] = useState<ProductItem[]>([]);
  const [messages, setMessages] = useState<PrivateMessage[]>([]);
  const [orders, setOrders] = useState<CartOrderRecord[]>([]);

  const [searchTabMode, setSearchTabMode] = useState<SearchTabMode>('two_tabs');
  const [storeNotice, setStoreNotice] = useState('');

  const [cartOpen, setCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartEntry[]>([]);

  const isAdmin = Boolean(
    firebaseUser?.emailVerified &&
      firebaseUser.email?.toLowerCase() === ROOT_ADMIN_EMAIL
  );

  // Startup connection check + Auth listener
  useEffect(() => {
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeView, selectedSellerUid]);

  // Public Marketplace Settings listener
  useEffect(() => {
    const settingsRef = doc(db, 'settings', 'marketplace');
    const unsub = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { searchTabMode?: SearchTabMode; storeNotice?: string };
          setSearchTabMode(data.searchTabMode === 'one_tab' ? 'one_tab' : 'two_tabs');
          setStoreNotice(data.storeNotice || '');
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'settings/marketplace')
    );
    return () => unsub();
  }, []);

  // Public Profiles listener (zero fake users — only real Firestore registrations)
  useEffect(() => {
    if (!authReady) return;
    const profilesRef = collection(db, 'profiles_public');
    const q = isAdmin ? profilesRef : query(profilesRef, where('isSuspended', '==', false));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ProfilePublic[] = snap.docs.map((d) => d.data() as ProfilePublic);
        setProfiles(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'profiles_public')
    );
    return () => unsub();
  }, [authReady, isAdmin]);

  // Published Products listener
  useEffect(() => {
    if (!authReady) return;
    const productsRef = collection(db, 'products');
    const q = isAdmin ? productsRef : query(productsRef, where('status', '==', 'active'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ProductItem[] = snap.docs.map((d) => d.data() as ProductItem);
        setUserProducts(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'products')
    );
    return () => unsub();
  }, [authReady, isAdmin]);

  // Authenticated User Private Messages & Orders listeners
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setMessages([]);
      setOrders([]);
      return;
    }

    let receivedMsgs: PrivateMessage[] = [];
    let sentMsgs: PrivateMessage[] = [];
    const mergeMsgs = () => {
      const byId = new Map<string, PrivateMessage>();
      for (const m of [...receivedMsgs, ...sentMsgs]) {
        byId.set(m.id, m);
      }
      setMessages(Array.from(byId.values()));
    };

    const unsubReceived = onSnapshot(
      query(collection(db, 'messages'), where('recipientUid', '==', firebaseUser.uid)),
      (snap) => {
        receivedMsgs = snap.docs.map((d) => d.data() as PrivateMessage);
        mergeMsgs();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'messages')
    );

    const unsubSent = onSnapshot(
      query(collection(db, 'messages'), where('senderUid', '==', firebaseUser.uid)),
      (snap) => {
        sentMsgs = snap.docs.map((d) => d.data() as PrivateMessage);
        mergeMsgs();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'messages')
    );

    const unsubOrders = onSnapshot(
      query(collection(db, 'cart_orders'), where('buyerUid', '==', firebaseUser.uid)),
      (snap) => {
        setOrders(snap.docs.map((d) => d.data() as CartOrderRecord));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'cart_orders')
    );

    return () => {
      unsubReceived();
      unsubSent();
      unsubOrders();
    };
  }, [authReady, firebaseUser]);

  const currentProfile = useMemo(
    () => (firebaseUser ? profiles.find((p) => p.uid === firebaseUser.uid) ?? null : null),
    [firebaseUser, profiles]
  );

  const allCatalogProducts = useMemo(() => {
    const activeUserItems = userProducts.filter((p) => p.status === 'active');
    return [...activeUserItems, ...OFFICIAL_STORE_ITEMS];
  }, [userProducts]);

  const selectedProfile = useMemo(
    () => profiles.find((p) => p.uid === selectedSellerUid) ?? null,
    [profiles, selectedSellerUid]
  );

  async function getIdTokenOrThrow(): Promise<string> {
    if (!auth.currentUser) {
      throw new Error('Faça login com sua conta Google primeiro.');
    }
    return auth.currentUser.getIdToken();
  }

  async function apiJson<T>(url: string, body?: unknown): Promise<T> {
    const token = await getIdTokenOrThrow();
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = (await res.json()) as T & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || `Erro HTTP ${res.status}`);
    }
    return data;
  }

  async function handleGoogleLogin(): Promise<FirebaseUser> {
    const cred = await signInWithPopup(auth, googleProvider);
    return cred.user;
  }

  async function handleUploadImage(file: File): Promise<string> {
    const token = await getIdTokenOrThrow();
    const formData = new FormData();
    formData.append('image', file);
    const res = await fetch('/api/uploads/image', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      throw new Error(data.error || 'Erro ao enviar imagem.');
    }
    return data.url;
  }

  async function handleUploadPaidFile(
    file: File
  ): Promise<{ fileId: string; fileName: string; sizeBytes: number }> {
    const token = await getIdTokenOrThrow();
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/files/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = (await res.json()) as {
      fileId?: string;
      fileName?: string;
      sizeBytes?: number;
      error?: string;
    };
    if (!res.ok || !data.fileId) {
      throw new Error(data.error || 'Erro ao subir arquivo de até 100 MB.');
    }
    return {
      fileId: data.fileId,
      fileName: data.fileName || file.name,
      sizeBytes: data.sizeBytes || file.size,
    };
  }

  async function handleCheckHandleAvailable(handle: string, currentUid: string): Promise<boolean> {
    try {
      const snap = await getDoc(doc(db, 'handles', handle));
      if (!snap.exists()) return true;
      const data = snap.data() as { uid?: string };
      return data.uid === currentUid;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `handles/${handle}`);
    }
  }

  async function handleCompleteRegistration(payload: {
    username: string;
    handle: string;
    websiteDomain: string;
    bio: string;
    password: string;
    photoUrl: string;
  }) {
    if (!firebaseUser || !firebaseUser.email) {
      throw new Error('Autenticação Google necessária.');
    }

    const [{ passwordHash, passwordSalt }, sellerEval] = await Promise.all([
      apiJson<{ passwordHash: string; passwordSalt: string }>('/api/auth/hash-password', {
        password: payload.password,
      }),
      apiJson<{ confidenceScore: number; domainCoherent: boolean }>(
        '/api/decisions/evaluate-seller',
        {
          username: payload.username,
          handle: payload.handle,
          websiteDomain: payload.websiteDomain,
          bio: payload.bio,
        }
      ),
    ]);

    const uid = firebaseUser.uid;
    const batch = writeBatch(db);

    batch.set(doc(db, 'handles', payload.handle), {
      uid,
      handle: payload.handle,
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users_private', uid), {
      uid,
      email: firebaseUser.email.toLowerCase(),
      passwordHash,
      passwordSalt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'profiles_public', uid), {
      uid,
      username: payload.username,
      handle: payload.handle,
      websiteDomain: payload.websiteDomain,
      photoUrl: payload.photoUrl.slice(0, 2000),
      bio: payload.bio.slice(0, 300),
      confidenceScore: sellerEval.confidenceScore,
      isVerifiedSeller: Boolean(firebaseUser.emailVerified && sellerEval.domainCoherent),
      hasPaidUploadModule: false,
      isSuspended: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      // Immediately display the newly created account
      setActiveView('account');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `profiles_public/${uid}`);
    }
  }

  async function handleUpdateProfile(updates: {
    username: string;
    handle: string;
    websiteDomain: string;
    bio: string;
    photoUrl: string;
  }) {
    if (!firebaseUser || !currentProfile) return;
    const uid = firebaseUser.uid;
    if (updates.handle !== currentProfile.handle) {
      const available = await handleCheckHandleAvailable(updates.handle, uid);
      if (!available) {
        throw new Error(`O @${updates.handle} já pertence a outra conta.`);
      }
      await setDoc(doc(db, 'handles', updates.handle), {
        uid,
        handle: updates.handle,
        createdAt: serverTimestamp(),
      });
    }

    const evalRes = await apiJson<{ confidenceScore: number }>(
      '/api/decisions/evaluate-seller',
      {
        username: updates.username,
        handle: updates.handle,
        websiteDomain: updates.websiteDomain,
        bio: updates.bio,
      }
    );

    try {
      await updateDoc(doc(db, 'profiles_public', uid), {
        username: updates.username,
        handle: updates.handle,
        websiteDomain: updates.websiteDomain,
        bio: updates.bio,
        photoUrl: updates.photoUrl.slice(0, 2000),
        confidenceScore: evalRes.confidenceScore,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `profiles_public/${uid}`);
    }
  }

  async function handleActivatePaidModule(payerName: string, paymentMethod: string) {
    if (!firebaseUser) return;
    const uid = firebaseUser.uid;
    const billing = await apiJson<{
      planName: string;
      amountCents: number;
      paymentMethod: string;
      receiptCode: string;
    }>('/api/billing/activate-upload-module', { payerName, paymentMethod });

    try {
      await setDoc(doc(db, 'module_orders', uid), {
        uid,
        planName: billing.planName,
        amountCents: billing.amountCents,
        paymentMethod: billing.paymentMethod,
        status: 'paid',
        receiptCode: billing.receiptCode,
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'profiles_public', uid), {
        hasPaidUploadModule: true,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `module_orders/${uid}`);
    }
  }

  async function handlePublishProduct(payload: {
    title: string;
    description: string;
    priceCents: number;
    imageUrl: string;
    externalLink: string;
    downloadFileId: string;
    downloadFileName: string;
    downloadFileSizeBytes: number;
  }) {
    if (!firebaseUser || !currentProfile) {
      throw new Error('Conclua seu cadastro antes de publicar.');
    }

    const decision = await apiJson<{
      approved: boolean;
      category: string;
      trustScore: number;
    }>('/api/decisions/evaluate-listing', {
      title: payload.title,
      description: payload.description,
      priceCents: payload.priceCents,
      externalLink: payload.externalLink,
      hasDownloadFile: Boolean(payload.downloadFileId),
    });

    if (!decision.approved) {
      throw new Error(
        'Publicação recusada pela verificação de segurança. Revise o título e descrição para garantir clareza ao comprador.'
      );
    }

    const productId = crypto.randomUUID();
    try {
      await setDoc(doc(db, 'products', productId), {
        id: productId,
        sellerUid: firebaseUser.uid,
        sellerName: currentProfile.username,
        sellerHandle: currentProfile.handle,
        title: payload.title,
        description: payload.description,
        category: decision.category,
        priceCents: payload.priceCents,
        imageUrl: payload.imageUrl.slice(0, 2000),
        externalLink: payload.externalLink.slice(0, 1000),
        downloadFileId: payload.downloadFileId,
        downloadFileName: payload.downloadFileName,
        downloadFileSizeBytes: payload.downloadFileSizeBytes,
        decisionTrustScore: decision.trustScore,
        decisionCategory: decision.category,
        decisionApproved: decision.approved,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `products/${productId}`);
    }
  }

  async function handleSendPrivateMessage(recipient: ProfilePublic, body: string) {
    if (!firebaseUser || !currentProfile) {
      throw new Error('Entre e conclua seu perfil para enviar mensagens privadas.');
    }
    const msgId = crypto.randomUUID();
    try {
      await setDoc(doc(db, 'messages', msgId), {
        id: msgId,
        senderUid: firebaseUser.uid,
        senderName: currentProfile.username,
        senderHandle: currentProfile.handle,
        recipientUid: recipient.uid,
        recipientName: recipient.username,
        recipientHandle: recipient.handle,
        body,
        read: false,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `messages/${msgId}`);
    }
  }

  async function handleReplyMessage(
    recipientUid: string,
    recipientName: string,
    recipientHandle: string,
    body: string
  ) {
    if (!firebaseUser || !currentProfile) return;
    const msgId = crypto.randomUUID();
    try {
      await setDoc(doc(db, 'messages', msgId), {
        id: msgId,
        senderUid: firebaseUser.uid,
        senderName: currentProfile.username,
        senderHandle: currentProfile.handle,
        recipientUid,
        recipientName,
        recipientHandle,
        body,
        read: false,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `messages/${msgId}`);
    }
  }

  async function handleMarkMessageRead(messageId: string) {
    try {
      await updateDoc(doc(db, 'messages', messageId), { read: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `messages/${messageId}`);
    }
  }

  async function handleDeleteProduct(productId: string) {
    try {
      await deleteDoc(doc(db, 'products', productId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
    }
  }

  async function handleSaveMarketplaceSettings(mode: SearchTabMode, notice: string) {
    if (!firebaseUser) return;
    try {
      await setDoc(doc(db, 'settings', 'marketplace'), {
        searchTabMode: mode,
        storeNotice: notice,
        updatedByUid: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/marketplace');
    }
  }

  async function handleAdminToggleVerify(uid: string, nextValue: boolean) {
    try {
      await updateDoc(doc(db, 'profiles_public', uid), {
        isVerifiedSeller: nextValue,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `profiles_public/${uid}`);
    }
  }

  async function handleAdminToggleSuspend(uid: string, nextValue: boolean) {
    try {
      await updateDoc(doc(db, 'profiles_public', uid), {
        isSuspended: nextValue,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `profiles_public/${uid}`);
    }
  }

  async function handleAdminTogglePaidModule(uid: string, nextValue: boolean) {
    await apiJson('/api/admin/set-upload-module', { targetUid: uid, enabled: nextValue });
    try {
      if (nextValue) {
        await setDoc(doc(db, 'module_orders', uid), {
          uid,
          planName: 'Módulo 100 MB (Admin)',
          amountCents: 0,
          paymentMethod: 'Liberação Administrativa',
          status: 'paid',
          receiptCode: 'ADMIN-GRANT',
          createdAt: serverTimestamp(),
        });
      }
      await updateDoc(doc(db, 'profiles_public', uid), {
        hasPaidUploadModule: nextValue,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `profiles_public/${uid}`);
    }
  }

  async function handleAdminSetProductStatus(
    productId: string,
    status: 'active' | 'flagged' | 'removed'
  ) {
    try {
      await updateDoc(doc(db, 'products', productId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
    }
  }

  function handleAddToCart(product: ProductItem) {
    setCartItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    setCartOpen(true);
  }

  function handleUpdateCartQty(productId: string, delta: number) {
    setCartItems((prev) =>
      prev
        .map((entry) =>
          entry.product.id === productId
            ? { ...entry, quantity: entry.quantity + delta }
            : entry
        )
        .filter((entry) => entry.quantity > 0)
    );
  }

  function handleRemoveCartItem(productId: string) {
    setCartItems((prev) => prev.filter((entry) => entry.product.id !== productId));
  }

  async function handleCheckout(): Promise<string> {
    if (!firebaseUser) {
      throw new Error('Autenticação necessária.');
    }
    const orderId = crypto.randomUUID();
    const totalCents = cartItems.reduce(
      (sum, e) => sum + e.product.priceCents * e.quantity,
      0
    );
    const itemCount = cartItems.reduce((sum, e) => sum + e.quantity, 0);
    const itemsSummary = cartItems
      .map((e) => `${e.quantity}x ${e.product.title}`)
      .join(', ')
      .slice(0, 1000);

    try {
      await setDoc(doc(db, 'cart_orders', orderId), {
        id: orderId,
        buyerUid: firebaseUser.uid,
        itemsSummary,
        itemCount,
        totalCents,
        status: 'confirmed',
        createdAt: serverTimestamp(),
      });
      setCartItems([]);
      return orderId;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `cart_orders/${orderId}`);
    }
  }

  function handleOpenSellerProfile(sellerUid: string) {
    setSelectedSellerUid(sellerUid);
    setActiveView('profile');
  }

  const totalCartCount = cartItems.reduce((sum, entry) => sum + entry.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4] text-[#121212]">
      <Header
        activeView={activeView}
        onNavigate={setActiveView}
        cartCount={totalCartCount}
        onOpenCart={() => setCartOpen(true)}
        isSignedIn={Boolean(firebaseUser)}
        isAdmin={isAdmin}
      />

      <main className="flex-1">
        {activeView === 'home' && (
          <StoreHome
            products={allCatalogProducts}
            storeNotice={storeNotice}
            onAddToCart={handleAddToCart}
            onOpenSeller={handleOpenSellerProfile}
            onNavigateSearch={() => setActiveView('search')}
            onNavigatePublish={() => setActiveView('publish')}
          />
        )}

        {activeView === 'search' && (
          <SearchView
            searchTabMode={searchTabMode}
            products={allCatalogProducts}
            profiles={profiles}
            onAddToCart={handleAddToCart}
            onOpenSeller={handleOpenSellerProfile}
          />
        )}

        {activeView === 'profile' && (
          <SellerProfileView
            profile={selectedProfile}
            sellerProducts={userProducts.filter(
              (p) => p.sellerUid === selectedSellerUid && p.status === 'active'
            )}
            currentUid={firebaseUser?.uid ?? null}
            onBack={() => setActiveView('search')}
            onAddToCart={handleAddToCart}
            onSendPrivateMessage={handleSendPrivateMessage}
            onRequireAuth={() => setActiveView('register')}
          />
        )}

        {activeView === 'register' && (
          <RegisterView
            firebaseUser={firebaseUser}
            existingProfile={currentProfile}
            onGoogleLogin={handleGoogleLogin}
            onUploadImage={handleUploadImage}
            onCheckHandleAvailable={handleCheckHandleAvailable}
            onCompleteRegistration={handleCompleteRegistration}
            onGoToAccount={() => setActiveView('account')}
          />
        )}

        {activeView === 'publish' && (
          <PublishView
            firebaseUser={firebaseUser}
            profile={currentProfile}
            onRequireRegister={() => setActiveView('register')}
            onUploadImage={handleUploadImage}
            onUploadPaidFile={handleUploadPaidFile}
            onActivatePaidModule={handleActivatePaidModule}
            onPublishProduct={handlePublishProduct}
          />
        )}

        {activeView === 'account' && (
          <AccountView
            firebaseUser={firebaseUser}
            profile={currentProfile}
            myProducts={userProducts.filter((p) => p.sellerUid === firebaseUser?.uid)}
            messages={messages}
            orders={orders}
            isAdmin={isAdmin}
            onRequireRegister={() => setActiveView('register')}
            onUpdateProfile={handleUpdateProfile}
            onUploadImage={handleUploadImage}
            onDeleteProduct={handleDeleteProduct}
            onMarkMessageRead={handleMarkMessageRead}
            onReplyMessage={handleReplyMessage}
            onActivatePaidModule={handleActivatePaidModule}
            onOpenPublicProfile={handleOpenSellerProfile}
            onOpenPublish={() => setActiveView('publish')}
            onOpenAdmin={() => setActiveView('admin')}
            onSignOut={async () => {
              await signOut(auth);
              setActiveView('home');
            }}
          />
        )}

        {activeView === 'admin' && (
          <AdminView
            isAdmin={isAdmin}
            searchTabMode={searchTabMode}
            storeNotice={storeNotice}
            profiles={profiles}
            products={userProducts}
            onSaveMarketplaceSettings={handleSaveMarketplaceSettings}
            onToggleVerifySeller={handleAdminToggleVerify}
            onToggleSuspendSeller={handleAdminToggleSuspend}
            onTogglePaidModule={handleAdminTogglePaidModule}
            onSetProductStatus={handleAdminSetProductStatus}
            onDeleteProduct={handleDeleteProduct}
          />
        )}
      </main>

      <footer className="border-t border-[#E5E2DC] bg-white">
        <div className="max-w-[1280px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5C5A54]">
          <span>TudoLouco · Mercado de Itens, Baralhos e Arquivos Digitais</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveView('search')}
              className="hover:text-[#121212] cursor-pointer"
            >
              Buscar
            </button>
            <button
              type="button"
              onClick={() => setActiveView('publish')}
              className="hover:text-[#121212] cursor-pointer"
            >
              Publicar
            </button>
            <button
              type="button"
              onClick={() => setActiveView('register')}
              className="hover:text-[#121212] cursor-pointer"
            >
              Cadastro
            </button>
          </div>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        items={cartItems}
        isSignedIn={Boolean(firebaseUser)}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onCheckout={handleCheckout}
        onRequireAuth={() => setActiveView('register')}
      />
    </div>
  );
}
