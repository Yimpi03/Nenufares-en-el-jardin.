import { useModuleText } from "../../commerce/useModuleText";
function ShippingBanner() {
  const text = useModuleText("Aviso de envío");

  return (
    <div className="shipping-banner">
      <div className="shipping-line"></div>
      <div>
        <p>{text("0")} </p>
        <strong>
          {text("1")} 
        </strong>
      </div>
    </div>
  );
}

export default ShippingBanner;
