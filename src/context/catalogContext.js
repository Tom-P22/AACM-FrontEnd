import { createContext, useContext } from "react";

export const ContentContext = createContext();

export function useContent() {
  const context = useContext(ContentContext);
  if (!context) throw new Error("useContent debe usarse dentro de ContentProvider");
  return context;
}
