import { useEffect, useState } from "react";
import { listActiveCourts } from "../utils/gatewayCanchas.js";
import { listEquipment } from "../utils/gatewayInventario";
import { getWebpayAmount } from "../utils/gatewayWebpay";
import { INITIAL_PRODUCTS } from "../data/products";
import { capacity } from "../utils/inventory";

const courtImages = {
  PASTO_NATURAL: "/img/TallerFutbol.jpg",
  SINTETICA: "/img/CanchaSintetica.jpg",
  ARCILLA: "/img/CanchaTenisArcilla.jpg",
  PARQUET: "/img/Basketball.jpg",
};

function equipmentProduct(item, localProducts) {
  const name = item.nombre.toLowerCase();
  const reference = localProducts.find((product) => product.nombre.toLowerCase() === name);
  const clothing = /peto|camiseta|indumentaria/.test(name);
  return {
    id: `implemento-${item.id}`,
    equipmentId: item.id,
    nombre: item.nombre,
    categoria: reference?.categoria ?? (clothing ? "Indumentaria" : "Implementos"),
    precio: Number.isFinite(item.precio) ? Math.round(item.precio) : null,
    imagen: reference?.imagen ?? (clothing ? "/img/PetosDeportivos.jpg" : /tenis|raqueta/.test(name) ? "/img/RaquetasPelotasTenis.jpg" : "/img/BalonFutbolN5.jpg"),
    descripcion: item.idRecinto ? `Recinto municipal N.º ${item.idRecinto}` : "",
    stock: item.stockDisponible,
  };
}

export function useGatewayCatalog(usesBackend, localProducts) {
  const [catalog, setCatalog] = useState({ courts: [], loading: true, error: "" });
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [webpayAmount, setWebpayAmount] = useState(null);
  const [equipment, setEquipment] = useState({ items: [], loading: true, error: "" });

  useEffect(() => {
    if (!usesBackend) return;
    const controller = new AbortController();
    listActiveCourts(controller.signal)
      .then((courts) => {
        if (!controller.signal.aborted) setCatalog({ courts, loading: false, error: "" });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setCatalog({ courts: [], loading: false, error: error.message });
      });
    return () => controller.abort();
  }, [usesBackend, catalogAttempt]);

  useEffect(() => {
    if (!usesBackend) return;
    const controller = new AbortController();
    getWebpayAmount(controller.signal)
      .then((amount) => { if (!controller.signal.aborted) setWebpayAmount(amount); })
      .catch(() => { if (!controller.signal.aborted) setWebpayAmount(null); });
    return () => controller.abort();
  }, [usesBackend, catalogAttempt]);

  useEffect(() => {
    if (!usesBackend) return;
    const controller = new AbortController();
    listEquipment(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setEquipment({ items, loading: false, error: "" });
      })
      .catch(() => {
        if (!controller.signal.aborted) setEquipment({ items: [], loading: false, error: "El inventario municipal no está disponible. Los implementos que se muestran son de referencia." });
      });
    return () => controller.abort();
  }, [usesBackend, catalogAttempt]);

  const managed = localProducts.filter((product) => {
    const initial = INITIAL_PRODUCTS.find((item) => item.id === product.id);
    return !initial || product.active === false || capacity(initial) !== product.stock ||
      ["nombre", "categoria", "precio", "descripcion", "imagen"].some((key) => initial[key] !== product[key]);
  });
  const sameName = (left, right) => left.nombre.toLowerCase() === right.nombre.toLowerCase();
  const products = usesBackend ? [
    ...catalog.courts.map((court) => ({
      id: `cancha-${court.idCancha}`,
      courtId: court.idCancha,
      nombre: court.nombre,
      categoria: "Canchas",
      precio: webpayAmount ?? court.precio,
      imagen: courtImages[court.tipoDeCancha] ?? "/img/CanchaSintetica.jpg",
      descripcion: [court.recinto, court.direccion].filter(Boolean).join(" · "),
      capacidad: court.capacidad,
      tipoDeCancha: court.tipoDeCancha,
    })),
    ...equipment.items.map((item) => equipmentProduct(item, localProducts)),
    ...managed.filter((product) => !catalog.courts.some((court) => sameName(court, product)) &&
      !equipment.items.some((item) => sameName(item, product))),
    ...((equipment.loading || equipment.error) ? localProducts.filter((product) =>
      product.categoria !== "Canchas" && !managed.includes(product)) : []),
  ] : localProducts;
  const refreshCatalog = () => {
    setCatalog({ courts: [], loading: true, error: "" });
    setCatalogAttempt((attempt) => attempt + 1);
  };
  const cartProducts = usesBackend ? [
    ...products.filter((item) => Number.isFinite(item.precio)),
    ...localProducts.filter((item) => !products.some((product) => product.id === item.id)),
  ] : products;
  return { catalogProducts: products, cartProducts, catalog, equipment, refreshCatalog };
}
