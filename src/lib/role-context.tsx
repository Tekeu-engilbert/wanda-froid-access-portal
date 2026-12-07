import { createContext, useContext } from "react";
import type { Role } from "./menus";

export type RoleContextValue = {
  /** Rôle d'affichage courant, toujours choisi parmi les rôles réellement attribués. */
  role: Role;
  /** Rôles attribués par la base ; ne jamais les modifier côté navigateur. */
  roles: Role[];
  /** Change uniquement le rôle d'affichage parmi les rôles autorisés. */
  setRole: (role: Role) => void;
  /** Mode local de démonstration, sans identité ni privilège Supabase. */
  isDemo: boolean;
};

export const RoleContext = createContext<RoleContextValue>({
  role: "employe",
  roles: [],
  setRole: () => {},
  isDemo: false,
});

export const useRole = () => useContext(RoleContext);
