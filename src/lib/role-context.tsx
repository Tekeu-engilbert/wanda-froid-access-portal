import { createContext, useContext } from "react";
import type { Role } from "./menus";

// TEMPORAIRE (maquette) : rôle choisi via « Voir en tant que ». À remplacer par la vraie connexion.
export const RoleContext = createContext<{ role: Role; setRole: (r: Role) => void }>({
  role: "admin",
  setRole: () => {},
});
export const useRole = () => useContext(RoleContext);
