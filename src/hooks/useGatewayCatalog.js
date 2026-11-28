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

export function courtProduct(court, webpayAmount, localProducts = []) {
  const reference = localProducts.find((item) => item.categoria === "Canchas" &&
    (item.courtId === court.idCancha || item.nombre.toLowerCase() === court.nombre.toLowerCase()));
  return {
    id: `cancha-${court.idCancha}`,
    courtId: court.idCancha,
    nombre: court.nombre,
    categoria: "Canchas",
    precio: webpayAmount ?? court.precio,
    imagen: reference?.imagen ?? courtImages[court.tipoDeCancha] ?? "/img/CanchaSintetica.jpg",
    descripcion: [court.recinto, court.direccion].filter(Boolean).join(" · "),
    capacidad: court.capacidad,
    tipoDeCancha: court.tipoDeCancha,
    direccion: court.direccion,
    recinto: court.recinto,
    fechaRegistro: court.fechaRegistro,
    active: court.activo !== false,
    stock: 1,
  };
}

export function equipmentProduct(item, localProducts) {
  const name = item.nombre.toLowerCase();
  const reference = localProducts.find((product) => product.nombre.toLowerCase() === name);
  const clothing = /peto|camiseta|indumentaria/.test(name);
  return {
    id: `implemento-${item.id}`,
    equipmentId: item.id,
    nombre: item.nombre,
    categoria: item.categoria ?? reference?.categoria ?? (clothing ? "Indumentaria" : "Implementos"),
    precio: Number.isFinite(item.precio) ? Math.round(item.precio) : null,
    imagen: item.imagen ?? reference?.imagen ?? (clothing ? "/img/PetosDeportivos.jpg" : /tenis|raqueta/.test(name) ? "/img/RaquetasPelotasTenis.jpg" : "/img/BalonFutbolN5.jpg"),
    descripcion: item.descripcion ?? (item.idRecinto ? "Recinto municipal N.º " + item.idRecinto : ""),
    stock: item.stockDisponible,
    idRecinto: item.idRecinto,
    active: item.activo !== false,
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
  const equipmentProducts = equipment.items.map((item) => equipmentProduct(item, localProducts));
  const products = usesBackend ? [
    ...catalog.courts.map((court) => courtProduct(court, webpayAmount, localProducts)),
    ...equipmentProducts,
    ...managed.filter((product) => !product.equipmentId && !product.courtId && !catalog.courts.some((court) => sameName(court, product)) &&
      !equipment.items.some((item) => sameName(item, product))),
    ...((equipment.loading || equipment.error) ? localProducts.filter((product) =>
      product.categoria !== "Canchas" && !product.equipmentId && !managed.includes(product)) : []),
  ] : localProducts;
  const refreshCatalog = () => {
    setCatalog({ courts: [], loading: true, error: "" });
    setCatalogAttempt((attempt) => attempt + 1);
  };
  const cartProducts = usesBackend ? [
    ...products.filter((item) => Number.isFinite(item.precio)),
    ...localProducts.filter((item) => !item.courtId && !products.some((product) => product.id === item.id)).map((item) => {
      if (item.equipmentId) {
        const product = equipmentProducts.find((entry) => entry.equipmentId === item.equipmentId);
        if (product) return { ...product, id: item.id };
        return equipment.loading || equipment.error ? { ...item, equipmentId: undefined } : { ...item, active: false };
      }
      if (item.categoria === "Canchas") return item;
      const matches = equipmentProducts.filter((product) => sameName(product, item) && product.categoria === item.categoria);
      return matches.length === 1 ? { ...matches[0], id: item.id } : item;
    }),
  ] : products;
  return { catalogProducts: products, cartProducts, catalog, equipment, refreshCatalog, webpayAmount };
}
