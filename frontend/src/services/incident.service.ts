import api from "./api";

export type IncidentCategory =
    | "FIRE"
    | "ROAD_ACCIDENT"
    | "MEDICAL"
    | "CRIME"
    | "NATURAL_DISASTER"
    | "OTHER";

export type IncidentStatus =
    | "REPORTED"
    | "UNDER_REVIEW"
    | "VERIFIED"
    | "REJECTED"
    | "ASSIGNED"
    | "IN_PROGRESS"
    | "RESOLVED";

export type DuplicateStatus =
    | "NONE"
    | "PENDING_REVIEW"
    | "CONFIRMED"
    | "NOT_DUPLICATE";

export interface IncidentLocation {
    latitude: number;
    longitude: number;
}

export interface IncidentReporter {
    _id: string;
    name: string;
    email: string;
}

export interface Incident {
    _id: string;
    title: string;
    description: string;
    category: IncidentCategory;
    status: IncidentStatus;
    location: IncidentLocation;
    reportedBy: string | IncidentReporter;
    assignedTo?: string | null;
    duplicateStatus?: DuplicateStatus;
    duplicateOf?: string | null;
    possibleDuplicateOf?: string | Incident | null;
    evidenceImage?: string | null;
    createdAt?: string;
    updatedAt?: string;
}

export interface CreateIncidentData {
    title: string;
    description: string;
    category: IncidentCategory;
    location: IncidentLocation;
    evidenceImage?: string;
}

export interface ApiListResponse<T> {
    success: boolean;
    count?: number;
    data: T[];
    message?: string;
}

export interface ApiItemResponse<T> {
    success: boolean;
    message?: string;
    data: T;
}

export const createIncident = async (data: CreateIncidentData) => {
    const response = await api.post<ApiItemResponse<Incident>>("/incidents", data);
    return response.data;
};

export const getIncidents = async () => {
    const response = await api.get<ApiListResponse<Incident>>("/incidents");
    return response.data;
};

export const getIncidentById = async (id: string) => {
    const response = await api.get<ApiItemResponse<Incident>>(`/incidents/${id}`);
    return response.data;
};

export const deleteIncident = async (id: string) => {
    const response = await api.delete<{ success: boolean; message: string }>(
        `/incidents/${id}`
    );
    return response.data;
};

export const updateIncidentStatus = async (id: string, status: IncidentStatus) => {
    const response = await api.patch<ApiItemResponse<Incident>>(
        `/incidents/${id}/status`,
        { status }
    );
    return response.data;
};

export const assignResponseTeam = async (id: string, responseTeamId: string) => {
    const response = await api.patch<ApiItemResponse<Incident>>(
        `/incidents/${id}/assign`,
        { responseTeamId }
    );
    return response.data;
};

export const getMyAssignedIncidents = async () => {
    const response = await api.get<ApiListResponse<Incident>>(
        "/incidents/my-assigned"
    );
    return response.data;
};

export const updateAssignedIncidentStatus = async (
    id: string,
    status: "IN_PROGRESS" | "RESOLVED"
) => {
    const response = await api.patch<ApiItemResponse<Incident>>(
        `/incidents/${id}/team-status`,
        { status }
    );
    return response.data;
};

export const getPossibleDuplicates = async () => {
    const response = await api.get<ApiListResponse<Incident>>(
        "/incidents/possible-duplicates"
    );
    return response.data;
};

export const confirmDuplicate = async (
    id: string,
    originalIncidentId: string
) => {
    const response = await api.patch<ApiItemResponse<Incident>>(
        `/incidents/${id}/confirm-duplicate`,
        { originalIncidentId }
    );
    return response.data;
};

export const markNotDuplicate = async (id: string) => {
    const response = await api.patch<ApiItemResponse<Incident>>(
        `/incidents/${id}/not-duplicate`
    );
    return response.data;
};
