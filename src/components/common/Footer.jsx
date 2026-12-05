import ContactLinks from "./ContactLinks";
import { useModuleText } from "../../commerce/useModuleText";
import {useStore} from '../../commerce/useStore';

import './Footer.css';

const Footer = () => {
  const text = useModuleText("Pie de página");

  const {store}=useStore();
  return (
    <footer className="site-footer">
      <div className="footer-container">
        
        {/* Columna 1: Logo y descripción */}
        <div className="footer-col-brand">
          <div className="footer-logo">
            {store?.settings?.brandLogoMode === "custom" && store?.settings?.brandLogo
              ? <img src={store.settings.brandLogo} alt="Nenúfares en el Jardín" className="nj-footer-brand-logo" />
              : <><span className="logo-aqua">{text("0")}  </span><span className="logo-flora">{text("1")}</span></>}
          </div>
          <p className="footer-brand-desc">
            {text("2")} 
          </p>
        </div>

        {/* Columna 2: Enlaces de Navegación */}
        <div className="footer-col-links">
          <h4>{text("3")} </h4>
          <ul>
            <li><a href="#productos">{text("4")} </a></li>
            <li><a href="#eventos">{text("5")} </a></li>
            <li><a href="#promociones">{text("6")} </a></li>
            <li><a href="#eventos">{text("7")} </a></li>
            <li><a href="#ubicacion">{text("8")} </a></li>
          </ul>
        </div>

        {/* Columna 3: Contacto */}
        <div className="footer-col-contact">
          <h4>{text("9")} </h4>
          <p>{store?.settings.sellerAddress||text("10")}</p>
          <ContactLinks settings={store?.settings} />
        </div>

      </div>

      {/* Línea divisoria y barra inferior */}
      <div className="footer-bottom-bar">
        <div className="footer-bottom-content">
          <span className="footer-copy">{text("11")} </span>
          <div className="footer-badges"><a href="/creditos-imagenes.html" target="_blank" rel="noreferrer">{text("12")} </a>
            <span>{text("13")} </span>
            <span>·</span>
            <span>{text("14")} </span>
            <span>·</span>
            <span>{text("15")} </span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
