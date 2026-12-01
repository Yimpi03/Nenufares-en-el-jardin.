import { createContext, useContext } from "react";
import { moduleText } from "../../shared/module-text.js";

export const ModuleTextContext = createContext({});
export function useModuleText(module) {
  const overrides = useContext(ModuleTextContext);
  return key => overrides[module]?.[key] ?? moduleText[module][key];
}
