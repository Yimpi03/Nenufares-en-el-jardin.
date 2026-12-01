import { useModuleText } from "../../commerce/useModuleText";
import { useStore } from "../../commerce/useStore";
import { money } from "../../../shared/commerce";
import "./PromoSection.css";
export default function PromoSection({ onAddToCart }) {
  const text = useModuleText("Paquetes y promociones");

  const { store, error } = useStore();
  return (
    <section className="promo-section" id="promociones">
      <div className="promo-header">
        <div>
          <p className="promo-kicker">{text("0")} </p>
          <h2 className="promo-title">
            {text("1")}  <span className="italic-pink">{text("2")} </span>
          </h2>
        </div>
        <p className="promo-header-desc">
          {text("3")} 
        </p>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="promo-cards-grid">
        {store?.packages.map((p) => (
          <article key={p.id} className={`promo-card ${p.theme}`}>
            <div className="promo-card-top">
              {p.image && (
                <figure className="promo-package-photo">
                  <img src={p.image} alt={p.imageCaption || p.title} loading="lazy" decoding="async" />
                  {p.imageCaption && <figcaption>{p.imageCaption}</figcaption>}
                </figure>
              )}
              <span className="promo-badge">
                {p.promotionPrice !== null && p.basePrice > 0
                  ? `${Math.round((1 - p.price / p.basePrice) * 100)}% ${text("4")}`
                  : text("5")}
              </span>
              <h3 className="promo-card-title">{p.title}</h3>
              <p className="promo-card-subtitle">{p.subtitle}</p>
              <p className="promo-card-desc">{p.description}</p>
              <p>{p.stock} {text("6")}</p>
            </div>
            <div className="promo-card-bottom">
              <div className="promo-pricing-row">
                <span className="promo-price">{money(p.price)}</span>
                {p.price < p.basePrice && <del>{money(p.basePrice)}</del>}
              </div>
              <button
                className="btn-solicitar"
                disabled={p.stock === 0}
                onClick={() =>
                  onAddToCart(
                    {
                      ...p,
                      name: p.title,
                      category: "Paquete",
                      shippingType: "pickup",
                      unit: "paquete",
                    },
                    1,
                  )
                }
              >
                {p.stock === 0 ? text("7") : text("8")}
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
