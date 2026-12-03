import api from "./api";

export interface RegisterData {
    name: string;
    email: string;
    password: string;
}

export interface LoginData {
    email: string;
    password: string;
}

export const register = async (data: RegisterData) => {
    const response = await api.post("/auth/register", data);
    return response.data;
};

export const login = async (data: LoginData) => {
    const response = await api.post("/auth/login", data);
    return response.data;
};

export const promoteToDispatcher = async (userId: string) => {
    const response = await api.patch("/auth/promote-dispatcher", { userId });
    return response.data;
};

export const promoteToResponseTeam = async (userId: string) => {
    const response = await api.patch("/auth/promote-response-team", { userId });
    return response.data;
};

export interface ResponseTeamMember {
    _id: string;
    name: string;
    email: string;
    activeAssignments: number;
    available: boolean;
}

export const getResponseTeams = async () => {
    const response = await api.get<{
        success: boolean;
        count: number;
        data: ResponseTeamMember[];
    }>("/auth/response-teams");
    return response.data;
};