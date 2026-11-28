import { useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { INITIAL_PRODUCTS } from "../data/products.js";
import { INITIAL_NEWS } from "../data/news.js";
import { createContentStore } from "../utils/content.js";
import { browserStorage } from "../utils/storage.js";
import { listNews, publishNews, saveNews } from "../utils/gatewayNoticias";
import { useGatewayCatalog } from "../hooks/useGatewayCatalog";

import { ContentContext } from "./catalogContext.js";

export function ContentProvider({ children }) {
  const { user, usesBackend, token } = useAuth();
  const newsToken = user?.role === "admin" ? token : null;
  const [remoteNews, setRemoteNews] = useState(null);
  const [newsFailure, setNewsFailure] = useState(null);
  const [newsRevision, setNewsRevision] = useState(0);
  const [store] = useState(() => createContentStore(browserStorage));
  const [state, setState] = useState(() => {
    try { return { ...store.load(), error: "" }; }
    catch (error) { return { products: INITIAL_PRODUCTS, news: INITIAL_NEWS, error: error.message }; }
  });
  useEffect(() => {
    const refresh = () => {
      try { setState({ ...store.load(), error: "" }); }
      catch (error) { setState((prev) => ({ ...prev, error: error.message })); }
    };
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [store]);

  const execute = (operation) => {
    try { setState({ ...operation(), error: "" }); return { success: true }; }
    catch (error) { return { success: false, message: error.message }; }
  };
  const gatewayCatalog = useGatewayCatalog(usesBackend, state.products);

  useEffect(() => {
    if (!usesBackend) return;
    const controller = new AbortController();
    listNews(newsToken, controller.signal)
      .then((items) => { if (!controller.signal.aborted) setRemoteNews({ items, token: newsToken, revision: newsRevision }); })
      .catch((error) => { if (!controller.signal.aborted) setNewsFailure({ message: error.message, token: newsToken, revision: newsRevision }); });
    return () => controller.abort();
  }, [newsToken, usesBackend, newsRevision]);

  const refreshNews = () => setNewsRevision((value) => value + 1);
  const newsError = newsFailure?.token === newsToken && newsFailure?.revision === newsRevision ? newsFailure.message : "";
  const current = remoteNews?.token === newsToken;
  const newsLoading = usesBackend && (!current || remoteNews?.revision !== newsRevision) && !newsError;
  async function updateNews(operation) {
    try {
      const record = await operation();
      setRemoteNews((prev) => prev?.token === newsToken ? {
        ...prev, items: [record, ...prev.items.filter((item) => item.id !== record.id)],
      } : prev);
      refreshNews();
      return { success: true };
    } catch (error) { return { success: false, message: error.message }; }
  }

  return <ContentContext.Provider value={{
    products: state.products, news: usesBackend ? (current ? remoteNews.items : []) : state.news,
    store, localNews: state.news, newsLoading, newsError: usesBackend ? newsError : "", refreshNews,
    ...gatewayCatalog,
    saveProduct: (data) => execute(() => store.saveProduct(user, data)),
    linkEquipment: (id, equipmentId) => execute(() => store.linkProduct(user, id, { equipmentId })),
    linkCourt: (id, courtId) => execute(() => store.linkProduct(user, id, { courtId })),
    saveNews: (data) => usesBackend ? updateNews(() => saveNews(data, newsToken)) : execute(() => store.saveNews(user, data)),
    toggleProduct: (id) => execute(() => store.toggleProduct(user, id)),
    toggleNews: (id, active) => usesBackend ? updateNews(() => publishNews(id, active, newsToken)) : execute(() => store.toggleNews(user, id)),
  }}>
    {state.error && <div className="alert alert-warning m-3" role="alert">{state.error}</div>}
    {children}
  </ContentContext.Provider>;
}
