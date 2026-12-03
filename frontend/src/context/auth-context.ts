import { createContext } from "react";
import type { LoginData } from "../services/auth.service";
import type { User } from "../types/auth.types";

export interface AuthContextType {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
    login: (data: LoginData) => Promise<void>;
    logout: () => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);
