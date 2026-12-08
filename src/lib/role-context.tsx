import { createContext, useContext } from "react";
import type { Role } from "./menus";

export type RoleContextValue = {
  /** Rôle d'affichage courant, toujours choisi parmi les rôles réellement attribués. */
  role: Role;
  /** Rôles attribués par la base ; ne jamais les modifier côté navigateur. */
  roles: Role[];
  /** Change uniquement le rôle d'affichage parmi les rôles autorisés. */
  setRole: (role: Role) => void;
  /** Indicateur de compatibilité historique, toujours faux depuis la suppression du mode démonstration. */
  isDemo: boolean;
};

export const RoleContext = createContext<RoleContextValue>({
  role: "employe",
  roles: [],
  setRole: () => {},
  isDemo: false,
});

export const useRole = () => useContext(RoleContext);
