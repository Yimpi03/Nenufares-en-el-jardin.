import { useStore } from './commerce/useStore';
import { family } from '../shared/commerce.js';
import { ModuleTextContext } from './commerce/useModuleText';
import { useState, useEffect, useCallback } from 'react';
import { api, adminPortal } from './api';
import AuthModal from './components/common/AuthModal';
import { useCatalogCollection } from './useCatalogCollection';
// Componentes globales (common)
import Navbar from './components/common/Navbar';
import Footer from './components/common/Footer';
import ShippingBanner from './components/common/ShippingBanner';

// Módulos de la tienda y carrito (features)
import ProductSection from './features/shop/ProductSection';
import CartDrawer from './features/shop/CartDrawer';
import PromoSection from './features/shop/PromoSection';
import AdminDashboard from './features/admin/AdminDashboard';
import EventsSection from './features/events/EventsSection';

import Hero from "./components/pages/Hero"; // o la ruta que tuviera
import LocationSection from "./components/pages/LocationSection";

import './App.css';
import './commerce/commerce.css';
import './design.css';
import Policies, {PolicyLink} from './commerce/Policies';

function App() {
  const { store } = useStore();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState([]);
  const [userSession, setUserSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [paymentReturn, setPaymentReturn] = useState(
    () => new URLSearchParams(window.location.search).get('payment') === 'review'
  );
  const [paymentResult, setPaymentResult] = useState('checking');
  const dismissPaymentReturn = () => {
    setPaymentReturn(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('payment');
    ['provider','kind','ref','result'].forEach(key => url.searchParams.delete(key));
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  };
  // Un retorno del navegador NO prueba que el cargo fuera aprobado. Se
  // consulta el pedido propio y el estado real en la API de Clip.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!paymentReturn || params.get('provider') !== 'clip' || !userSession) return;
    const kind = params.get('kind'), ref = params.get('ref');
    if (!['order','reservation'].includes(kind) ||
        !(/^[1-9][0-9]{0,17}$/.test(ref || '') ||
          /^[a-f0-9]{8}-[a-f0-9-]{27,36}$/i.test(ref || ''))) return;
    let live = true;
    api('/clip/verify/' + kind + '/' + encodeURIComponent(ref), { method: 'POST' })
      .then(result => {
        if (!live) return;
        setPaymentResult(result.status === 'approved' ? 'approved'
          : result.status === 'requires_review' ? 'requires_review' : 'pending');
        window.dispatchEvent(new Event('nenufares:updated'));
      })
      .catch(() => { if (live) setPaymentResult('pending'); });
    return () => { live = false; };
  }, [paymentReturn, userSession?.email]);

  const [productsData, setProductsData, loadProducts] = useCatalogCollection('products', setError);
  const [eventsData, setEventsData, loadEvents] = useCatalogCollection('events', setError);
  const [suppliersData, setSuppliersData, loadSuppliers] = useCatalogCollection('suppliers', setError);
  const [ordersData, setOrdersData, loadOrders] = useCatalogCollection('orders', setError);
  const refresh = useCallback(async () => {
    const catalog = await api('/catalog'); loadProducts(catalog.products); loadEvents(catalog.events);
    const {user} = await api('/me'); setUserSession(user);
    if(user) loadOrders(await api('/orders')); else loadOrders([]);
    if(user?.role === 'admin') loadSuppliers(await api('/suppliers')); else loadSuppliers([]);
  }, [loadProducts, loadEvents, loadSuppliers, loadOrders]);
  useEffect(() => { Promise.resolve().then(refresh).catch(e=>setError(e.message)).finally(()=>setReady(true)); }, [refresh]);
  useEffect(() => {
    const update=()=>refresh().catch(e=>setError(e.message));
    window.addEventListener('nenufares:updated', update);
    window.addEventListener('focus', update);
    return ()=>{window.removeEventListener('nenufares:updated',update);window.removeEventListener('focus',update);};
  }, [refresh]);
  const logout = async () => {try {await api('/logout',{method:'POST'});await refresh();} catch(e){setError(e.message);}};
  if(!ready) return <main className="atelier-loading" role="status"><span className="atelier-loading-mark" aria-hidden="true">✦</span><p>NENÚFARES EN EL JARDÍN</p><h1>Preparando tu jardín</h1><small>Conectando con la tienda…</small></main>;
  if(error) return <div role="alert" style={{padding:32}}><p>{error}</p><button onClick={()=>{setError('');refresh().catch(e=>setError(e.message));}}>Volver a cargar datos</button></div>;

  const handleAddToCart = (product, qty = 1) => {
    const categories = Array.isArray(product.families) && product.families.length
      ? product.families : [family(product.category)];
    const compatible = (store?.shipping || []).filter(method =>
      categories.every(category => method.families.includes(category)));
    const shippingType = compatible.some(method => method.id === product.shippingType)
      ? product.shippingType
      : (compatible.find(method => method.id === "pickup") ||
         compatible.find(method => method.id === "local") || compatible[0])?.id;
    const item = { ...product, shippingType };
    setCartItems((prevItems) => {
      const existingItem = prevItems.find((line) => line.id === item.id &&
        line.size === item.size && line.shippingType === item.shippingType);
      if (existingItem) {
        return prevItems.map((line) =>
          line.id === item.id && line.size === item.size && line.shippingType === item.shippingType
            ? { ...line, quantity: line.quantity + qty } : line);
      }
      return [...prevItems, { ...item, lineId: crypto.randomUUID(), quantity: qty }];
    });
  };

  const totalItemsCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  // VISTA DEL ADMINISTRADOR
  if (adminPortal && userSession?.role !== 'admin') {
    return <main className="atelier-loading"><AuthModal isOpen adminOnly onClose={()=>{}} onLoginSuccess={refresh}/></main>;
  }
  if (adminPortal && userSession && userSession.role === 'admin') {
    return (
      <><Policies/><AdminDashboard 
        adminEmail={userSession.email} 
        onLogout={logout} 
        eventsData={eventsData} 
        setEventsData={setEventsData}
        productsData={productsData}
        setProductsData={setProductsData}
        ordersData={ordersData}
        setOrdersData={setOrdersData}
        suppliersData={suppliersData}
        setSuppliersData={setSuppliersData}
      /></>
    );
  }

  // VISTA PÚBLICA DEL CLIENTE
  return (
    <ModuleTextContext.Provider value={store?.settings?.moduleText ?? {}}>
      <Policies/>
      <ShippingBanner />
      {paymentReturn && <div className="payment-review-notice" role="status">
        <div>
          <strong>{paymentResult === 'approved' ? '¡Pago confirmado por Clip!' :
            paymentResult === 'requires_review' ? 'Tu pago requiere revisión del vivero' :
            'Tu pago está en verificación'}</strong>
          <p>{new URLSearchParams(window.location.search).get('provider') === 'clip'
            ? paymentResult === 'approved'
              ? 'Clip confirmó el pago. Ya puedes consultar tu pedido o generar los boletos QR de tu reservación.'
              : 'Consultamos el estado del cobro directamente con Clip. Si ya pagaste, no intentes realizar otro cargo. Revisa Mis pedidos o Mis reservaciones; el regreso a la tienda no equivale a una aprobación.'
            : 'Consulta el estado en Mis pedidos. Volver a la tienda no significa que el pago haya sido aprobado.'}</p>
        </div>
        <button type="button" onClick={() => {
          if (userSession) window.dispatchEvent(new CustomEvent('nenufares:open-account', { detail: { tab: 'orders' } }));
          else window.dispatchEvent(new Event('nenufares:auth-required'));
        }}>Ver mis pedidos</button>
        <button type="button" onClick={dismissPaymentReturn} aria-label="Cerrar aviso de pago">×</button>
      </div>}
      <Navbar 
        onOpenCart={() => setIsCartOpen(true)} 
        cartCount={totalItemsCount} 
        userSession={userSession} 
        brandSettings={store?.settings}
        onSessionChange={refresh}
        onLogout={logout} 
      />
      <Hero />
      
      <ProductSection productsData={productsData} onAddToCart={handleAddToCart} />
      <EventsSection eventsData={eventsData} />
      
      <PromoSection onAddToCart={handleAddToCart} />
      <LocationSection />
      <Footer />
      <div className="commerce-footer"><PolicyLink/></div>
      
      <CartDrawer 
        userSession={userSession}
        productsData={productsData}
        isOpen={isCartOpen} 
        onClose={() => setIsCartOpen(false)}
        cartItems={cartItems}
        setCartItems={setCartItems}
      />
    </ModuleTextContext.Provider>
  );
}

export default App;
