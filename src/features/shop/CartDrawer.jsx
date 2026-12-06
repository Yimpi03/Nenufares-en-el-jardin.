import { useModuleText } from "../../commerce/useModuleText";
import { useRef, useState } from 'react';
import { X, Minus, Plus, ArrowRight } from 'lucide-react';
import CheckoutModal from './CheckoutModal'; // <-- Importamos el modal de pago
import './CartDrawer.css';
import Gallery from '../../commerce/Gallery';
import { useStore } from '../../commerce/useStore';
import { effectivePrice, family, money, sizes } from '../../../shared/commerce';
import CatalogImage from '../../components/common/CatalogImage';

const CartDrawer = ({ isOpen, onClose, cartItems, setCartItems, userSession, productsData }) => {
  const text = useModuleText("Carrito");
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false); // Estado para abrir la pasarela de pagos

  const { store } = useStore();
  const [draft, setDraft] = useState(null);
  const dialog = useRef(null);
  const [selectedId, setSelectedId] = useState(null);
  const item = cartItems.find(entry => entry.lineId === selectedId);
  const catalogProduct = item && productsData.find(entry => String(entry.id) === String(item.id));
  const product = catalogProduct || item;

  const showDetails = entry => {
    setSelectedId(entry.lineId);
    setDraft({ size: entry.size || 'mediano', shippingType: entry.shippingType || 'pickup', quantity: entry.quantity });
    dialog.current.showModal();
  };

  const isWaterlily = catalogProduct && family(product.category) === 'waterlily';
  const categories = product
    ? (Array.isArray(product.families) && product.families.length
        ? product.families : [family(product.category)]) : [];
  const unconfiguredPackage = String(product?.id || "").startsWith("promo-") &&
    (!Number.isSafeInteger(product?.logisticsUnits) || product.logisticsUnits < 1);
  const shipping = (store?.shipping ?? []).filter(method =>
    product && categories.every(category => method.families.includes(category)) &&
    !(unconfiguredPackage && ["national","correos_nacional"].includes(method.id)));
  const size = sizes.find(option => option.id === draft?.size);
  const price = product && item && (catalogProduct && item.size
    ? effectivePrice(product.basePrice ?? product.price, product.discountPercent, isWaterlily ? size?.priceExtra ?? 0 : 0)
    : item.price);
  const otherQuantity = item ? cartItems.filter(line => line.id === item.id && line.lineId !== item.lineId)
    .reduce((sum, line) => sum + line.quantity, 0) : 0;
  const maxQuantity = product ? Math.max(0, Number(product.stock ?? Infinity) - otherQuantity) : 0;
  const canSave = draft && Number.isInteger(draft.quantity) && draft.quantity > 0 && draft.quantity <= maxQuantity &&
    shipping.some(method => method.id === draft.shippingType);
  const saveDetails = () => {
    if (!canSave) return;
    setCartItems(lines => {
      const duplicate = lines.find(line => line.lineId !== item.lineId && line.id === item.id &&
        line.size === draft.size && line.shippingType === draft.shippingType);
      return lines.filter(line => line !== duplicate).map(line => line.lineId === selectedId
        ? { ...line, ...draft, price, quantity: draft.quantity + (duplicate?.quantity ?? 0) }
        : line);
    });
    dialog.current.close();
  };

  const updateQuantity = (id, change) => {
    setCartItems(items => 
      items.map(item => {
        if (item.lineId === id) {
          const newQuantity = Math.max(1, item.quantity + change);
          return { ...item, quantity: newQuantity };
        }
        return item;
      })
    );
  };

  const removeItem = (id) => {
    setCartItems(items => items.filter(item => item.lineId !== id));
  };

  const subtotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  return (
    <>
      <div className={`cart-overlay ${isOpen ? 'open' : ''}`} onClick={onClose} />
      
      <aside className={`cart-drawer ${isOpen ? 'open' : ''}`}>
        <header className="cart-header">
          <div>
            <h2>{text("0")} </h2>
            <span className="cart-count">{cartItems.length} ARTÍCULOS</span>
          </div>
          <button className="btn-close-cart" onClick={onClose}>
            <X size={20} strokeWidth={1.5} />
          </button>
        </header>

        <div className="cart-items-container">
          {cartItems.length === 0 ? (
            <p className="empty-cart-text">{text("1")} </p>
          ) : (
            cartItems.map((item) => (
              <div key={item.lineId} className="cart-item" onClick={event => { if (!event.target.closest("button")) showDetails(item); }}>
                <div className="item-image"><CatalogImage image={item.image} title={item.name || item.title} category={item.category} compact /></div>
                
                <div className="item-details">
                  <div className="item-title-row">
                    <h4><button type="button" className="cart-detail-link" onClick={() => showDetails(item)}>{item.name || item.title}</button></h4>
                    <button className="btn-remove-item" onClick={() => removeItem(item.lineId)}>
                      <X size={14} />
                    </button>
                  </div>
                  <p className="item-price-unit">${item.price.toFixed(2)}/{item.unit}</p>
                  
                  <div className="item-controls-row">
                    <div className="quantity-selector">
                      <button onClick={() => updateQuantity(item.lineId, -1)}><Minus size={14} /></button>
                      <span>{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.lineId, 1)}><Plus size={14} /></button>
                    </div>
                    <span className="item-total-price">
                      ${(item.price * item.quantity).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <footer className="cart-footer">
          <div className="summary-row">
            <span>{text("2")} </span>
            <span>${subtotal.toFixed(2)}</span>
          </div>
          <div className="summary-row">
            <span>{text("3")} </span>
            <span>{text("4")} </span>
          </div>
          <div className="summary-row total-row">
            <span>{text("5")} </span>
            <span>${subtotal.toFixed(2)}</span>
          </div>
          
          <button 
            className="btn-checkout" 
            onClick={() => {if(!userSession){onClose();window.dispatchEvent(new CustomEvent('nenufares:auth-required'));}else setIsCheckoutOpen(true);}}
            disabled={cartItems.length === 0}
            style={{ opacity: cartItems.length === 0 ? 0.6 : 1, cursor: cartItems.length === 0 ? 'not-allowed' : 'pointer' }}
          >
            {text("6")}  <ArrowRight size={16} />
          </button>
        </footer>
      </aside>

      <dialog ref={dialog} className="cart-detail-dialog" aria-label="Detalles del producto" onClose={() => setSelectedId(null)}>
        <div className="cart-detail-panel">
        <form method="dialog"><button className="cart-detail-close" aria-label="Cerrar detalles">×</button></form>
        {item && draft && (
          <div className="cart-detail-grid">
            <Gallery key={item.lineId} product={product} />
            <div className="cart-detail-info">
              <span className="cart-detail-kicker">{product.category}</span>
              <h2>{item.name || item.title}</h2>
              <p>{product.description}</p>
              <p><strong>{money(price)}</strong> / {item.unit}</p>
              {Number.isFinite(maxQuantity) && <p>{maxQuantity} disponibles para esta selección</p>}
              {isWaterlily && (
                <fieldset>
                  <legend>{text("7")} </legend>
                  <div className="cart-detail-sizes">
                    {sizes.map(option => (
                      <button key={option.id} type="button" aria-pressed={option.id === draft.size}
                        onClick={() => setDraft({ ...draft, size: option.id })}>
                        <strong>{option.name}</strong><small>{option.desc}</small>
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              {shipping.length > 0 && (
                <label>{text("8")} 
                  <select value={shipping.some(method => method.id === draft.shippingType) ? draft.shippingType : ''} onChange={event => setDraft({ ...draft, shippingType: event.target.value })}>
                    <option value="" disabled>{text("9")} </option>
                    {shipping.map(method => <option key={method.id} value={method.id}>
                      {method.label} · {method.quoteRequired ? 'Por cotizar' : money(method.cost)}
                    </option>)}
                  </select>
                </label>
              )}
              <label>{text("10")} 
                <input type="number" min="1" max={Number.isFinite(maxQuantity) ? maxQuantity : undefined}
                  value={draft.quantity || ''} onChange={event => setDraft({ ...draft, quantity: Number(event.target.value) })} />
              </label>
              <div className="cart-detail-total"><span>{text("11")} </span><strong>{money(price * draft.quantity)}</strong></div>
              <button className="cart-detail-save" type="button" disabled={!canSave} onClick={saveDetails}>{text("12")} </button>
            </div>
          </div>
        )}
        </div>
      </dialog>
      <CheckoutModal 
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        cartItems={cartItems}
        setCartItems={setCartItems}
      />
    </>
  );
};

export default CartDrawer;
