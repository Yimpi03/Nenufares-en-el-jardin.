import ModuleTextEditor from "../../commerce/ModuleTextEditor";
import BrandContactManager from "../../commerce/BrandContactManager";
import { useState } from "react";
import {
  Package,
  Archive,
  CalendarPlus,
  Users,
  Truck,
  LogOut,
  FileText,
  ShieldCheck,
} from "lucide-react";
import InventoryWorkspace from "./InventoryWorkspace";
import AdminEvents from "./AdminEvents";
import AdminAttendees from "./AdminAttendees";
import AdminOrders from "./AdminOrders";
import AdminSuppliers from "./AdminSuppliers";
import AdminStats from "./AdminStats";
import "./AdminDashboard.css";
import AdminAccount from "./AdminAccount";
import AdminCommerce from "../../commerce/AdminCommerce";

const AdminDashboard = ({
  adminEmail,
  onLogout,
  eventsData,
  setEventsData,
  productsData,
  ordersData,
  setOrdersData,
  suppliersData,
  setSuppliersData,
}) => {
  const [activeTab, setActiveTab] = useState("pedidos");
  const [inventoryTab, setInventoryTab] = useState("productos");
  const [orderEntryFilter, setOrderEntryFilter] = useState("all");
  const goToPickupOrders = () => {
    setOrderEntryFilter("pickup");
    setActiveTab("pedidos");
  };
  const navigateFromTexts = ({ tab, subtab }) => {
    if (tab === "inventario") setInventoryTab(subtab || "productos");
    setActiveTab(tab);
  };

  return (
    <div className="admin-layout">
      {/* BARRA LATERAL */}
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <h2 className="brand-title">Nenúfares</h2>
          <h2 className="brand-title italic-gold">en el jardín</h2>
          <span className="admin-badge">PANEL DE ADMINISTRACIÓN</span>
        </div>

        <div className="admin-user-info">
          <span className="user-label">Sesión activa:</span>
          <span className="user-email">
            {adminEmail || "admin@floresfinas.mx"}
          </span>
        </div>

        <nav className="admin-nav">
          <button
            className={`admin-nav-btn ${activeTab === "pedidos" ? "active" : ""}`}
            onClick={() => { setOrderEntryFilter("all"); setActiveTab("pedidos"); }}
          >
            <Package size={18} /> Gestión de Pedidos
          </button>

          <button
            className={`admin-nav-btn ${activeTab === "inventario" ? "active" : ""}`}
            onClick={() => { setInventoryTab("productos"); setActiveTab("inventario"); }}
          >
            <Archive size={18} /> Inventario del Vivero
          </button>

          <button
            className={`admin-nav-btn ${activeTab === "eventos" ? "active" : ""}`}
            onClick={() => setActiveTab("eventos")}
          >
            <CalendarPlus size={18} /> Publicar Eventos
          </button>

          <button
            className={`admin-nav-btn ${activeTab === "asistentes" ? "active" : ""}`}
            onClick={() => setActiveTab("asistentes")}
          >
            <Users size={18} /> Lista de Asistentes
          </button>

          <button
            className={`admin-nav-btn ${activeTab === "proveedores" ? "active" : ""}`}
            onClick={() => setActiveTab("proveedores")}
          >
            <Truck size={18} /> Gestión de Proveedores
          </button>
          <button
            className={`admin-nav-btn ${activeTab === "clientes" ? "active" : ""}`}
            onClick={() => setActiveTab("clientes")}
          >
            <Users size={18} /> Clientes y correos
          </button>
          <button
            className={`admin-nav-btn ${activeTab === "seguridad" && <AdminAccount email={adminEmail} onLogout={onLogout} />}
        {activeTab === "textos" ? "active" : ""}`}
            onClick={() => setActiveTab("textos")}
          >
            <FileText size={18} /> Editor de contenido
          </button>
          <button className={`admin-nav-btn ${activeTab === "contacto" ? "active" : ""}`}
            onClick={() => setActiveTab("contacto")}>
            Contacto, redes y logo
          </button>
          <button className={`admin-nav-btn ${activeTab === "seguridad" ? "active" : ""}`} onClick={() => setActiveTab("seguridad")}>
            <ShieldCheck size={18} /> Seguridad de la cuenta
          </button>
        </nav>

        <button className="admin-logout-btn" onClick={onLogout}>
          <LogOut size={18} /> Cerrar Sesión
        </button>
      </aside>

      {/* CONTENIDO PRINCIPAL */}
      <main className="admin-main-content">
        {activeTab === "textos" && <ModuleTextEditor onNavigate={navigateFromTexts} />}
        {activeTab === "contacto" && <BrandContactManager />}
        {activeTab === "clientes" && <AdminCommerce tab="clientes" />}
        {activeTab === "finanzas" && (
          <AdminStats ordersData={ordersData} productsData={productsData} />
        )}

        {activeTab === "pedidos" && (
          <AdminOrders key={orderEntryFilter} initialFilter={orderEntryFilter} ordersData={ordersData} setOrdersData={setOrdersData} />
        )}

        {activeTab === "inventario" && (
          <InventoryWorkspace key={inventoryTab} initialTab={inventoryTab} productsData={productsData} onManagePickups={goToPickupOrders} />
        )}

        {activeTab === "eventos" && (
          <AdminEvents eventsData={eventsData} setEventsData={setEventsData} />
        )}

        {activeTab === "asistentes" && (
          <AdminAttendees eventsData={eventsData} />
        )}

        {activeTab === "proveedores" && (
          <AdminSuppliers
            suppliersData={suppliersData}
            setSuppliersData={setSuppliersData}
          />
        )}
      </main>
    </div>
  );
};

export default AdminDashboard;
