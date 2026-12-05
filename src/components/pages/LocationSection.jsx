import ContactLinks from "../common/ContactLinks";
import { useModuleText } from "../../commerce/useModuleText";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, MapPin, Navigation, Truck } from "lucide-react";
import { useStore } from "../../commerce/useStore";
import { PolicyLink } from "../../commerce/Policies";
import "./LocationSection.css";

const MAPS_OFFICIAL = "https://maps.app.goo.gl/mwfUtmTn1XcmLdSr7?g_st=aw";

export default function LocationSection() {
  const locationText = useModuleText("Ubicación");
  const text = useModuleText("Proveedores");

  const { store } = useStore();
  const s = store?.settings;
  const track = useRef(null);
  const [suppliers, setSuppliers] = useState([]);
  const [hasPrev, setHasPrev] = useState(false);
  const [hasNext, setHasNext] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () => {
      fetch("/api/public-suppliers")
        .then(r => { if (!r.ok) throw new Error("Distribuidores no disponibles"); return r.json(); })
        .then(data => { if (active) setSuppliers(Array.isArray(data) ? data : []); })
        .catch(() => {});
    };
    load();
    window.addEventListener("nenufares:updated", load);
    return () => { active = false; window.removeEventListener("nenufares:updated", load); };
  }, []);
  const updateArrows = () => {
    const el = track.current;
    if (!el) return;
    setHasPrev(el.scrollLeft > 3);
    setHasNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 3);
  };
  useEffect(() => {
    updateArrows();
    window.addEventListener("resize", updateArrows);
    return () => window.removeEventListener("resize", updateArrows);
  }, [suppliers]);
  const move = dir => {
    const el = track.current;
    if (!el) return;
    const card = el.querySelector(".nj-supplier-card");
    el.scrollBy({ left: dir * (card ? card.getBoundingClientRect().width + 20 : el.clientWidth), behavior: "smooth" });
  };

  const embedUrl = s?.sellerAddress?.trim()
    ? `https://maps.google.com/maps?q=${encodeURIComponent(s.sellerAddress)}&z=15&output=embed`
    : null;
  return <section className="location-section" id="ubicacion">
    <div className="location-header">
      <p className="location-kicker">{locationText("0")} </p>
      <h2 className="location-title">{locationText("1")}  <span className="italic-pink">{locationText("2")} </span></h2>
    </div>
    <div className="location-body-grid">
      <div className="location-info-col">
        <div className="loc-info-block"><div className="loc-icon-wrap"><MapPin size={19}/></div>
          <div className="loc-text-wrap">
            <span className="loc-label">{locationText("3")} </span>
            <p>{s?.sellerAddress || locationText("4")}</p>
          </div>
        </div>
        <div className="loc-info-block"><div className="loc-icon-wrap"><Navigation size={19}/></div><div className="loc-text-wrap">
          <span className="loc-label">{locationText("5")} </span>
          <ContactLinks settings={s} />
        </div></div>
        <a href={MAPS_OFFICIAL} target="_blank" rel="noopener noreferrer" className="btn-google-maps">
          <Navigation size={17}/> {locationText("6")} 
        </a>
      </div>
      <div className="nj-location-map">
        {embedUrl ? <iframe title="Mapa del establecimiento" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={embedUrl} allowFullScreen/> :
          <div className="nj-location-map-empty"><MapPin size={46}/><h3>{locationText("7")} </h3>
            <p>{locationText("8")} </p>
            <a href={MAPS_OFFICIAL} target="_blank" rel="noopener noreferrer" className="btn-google-maps">{locationText("9")} </a>
          </div>}
      </div>
    </div>
    <div className="commerce-note nj-location-shipping">
      <h3>{locationText("10")} </h3>
      <p>{locationText("11")} </p>
      <p>{locationText("12")}  <PolicyLink>{locationText("13")} </PolicyLink></p>
    </div>
    <div className="suppliers-section">
      <div className="suppliers-header">
        <span className="suppliers-kicker">{text("0")} </span>
        <h3 className="suppliers-title">{text("1")} </h3>
        <p className="nj-supplier-note">{text("2")} </p>
      </div>
      {suppliers.length ? <div className="nj-supplier-wrap">
        <button type="button" onClick={() => move(-1)} disabled={!hasPrev} aria-label="Proveedor anterior" className="pagination-arrow"><ChevronLeft/></button>
        <div className="nj-supplier-track" ref={track} onScroll={updateArrows} tabIndex={0} aria-label="Listado desplazable de proveedores">
          {suppliers.map((supplier) => <article className="nj-supplier-card" key={supplier.id}>
            <div className="nj-supplier-brand">
              {supplier.image
                ? <img className="nj-supplier-logo" src={supplier.image} alt={`Logotipo de ${supplier.name}`} loading="lazy" decoding="async" />
                : <div className="nj-supplier-logo-placeholder" aria-hidden="true"><Truck size={32}/></div>}
            </div>
            <div className="nj-supplier-copy"><h4>{supplier.name}</h4><p>{supplier.category || text("3")}</p></div>
          </article>)}
        </div>
        <button type="button" onClick={() => move(1)} disabled={!hasNext} aria-label="Siguiente proveedor" className="pagination-arrow"><ChevronRight/></button>
      </div> : <p className="nj-supplier-note">{text("4")} </p>}
    </div>
  </section>;
}
