import { useState, type ReactNode } from "react";
import api from "../services/api";
import { login as loginService, type LoginData } from "../services/auth.service";
import type { AuthResponse, User } from "../types/auth.types";
import { AuthContext } from "./auth-context";

function readStoredUser(): User | null {
    const savedUser = localStorage.getItem("user");
    if (!savedUser) return null;

    try {
        return JSON.parse(savedUser) as User;
    } catch {
        localStorage.removeItem("user");
        return null;
    }
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(readStoredUser);
    const [token, setToken] = useState<string | null>(() => {
        return localStorage.getItem("token");
    });

    const login = async (data: LoginData) => {
        const response: AuthResponse = await loginService(data);

        setUser(response.user);
        setToken(response.token);

        localStorage.setItem("user", JSON.stringify(response.user));
        localStorage.setItem("token", response.token);

        api.defaults.headers.common.Authorization = `Bearer ${response.token}`;
    };

    const logout = () => {
        setUser(null);
        setToken(null);

        localStorage.removeItem("user");
        localStorage.removeItem("token");

        delete api.defaults.headers.common.Authorization;
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                isAuthenticated: Boolean(token && user),
                login,
                logout
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};
