import { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIcon,
    ChartIcon,
    FileTextIcon,
    GridIcon,
    LayersIcon,
    MapPinIcon,
    RefreshIcon,
    ShieldAlertIcon
} from "../../components/Icons";
import IncidentMap from "../../components/IncidentMap";
import { useAuth } from "../../hooks/useAuth";
import {
    getResponseTeams,
    type ResponseTeamMember
} from "../../services/auth.service";
import {
    assignResponseTeam,
    confirmDuplicate,
    getIncidents,
    getPossibleDuplicates,
    markNotDuplicate,
    updateIncidentStatus,
    type Incident,
    type IncidentCategory,
    type IncidentStatus
} from "../../services/incident.service";
import { getErrorMessage } from "../../utils/error";
import "../../styles/dashboard.css";
import "./DispatcherDashboard.css";

type NavSection =
    | "overview"
    | "queue"
    | "duplicates"
    | "teams"
    | "map"
    | "reports";
type StatusFilter = "ALL" | IncidentStatus;

function getPriority(category: IncidentCategory): {
    label: string;
    cls: "critical" | "high" | "medium" | "normal";
} {
    switch (category) {
        case "FIRE":
        case "MEDICAL":
            return { label: "Critical", cls: "critical" };
        case "CRIME":
        case "NATURAL_DISASTER":
            return { label: "High", cls: "high" };
        case "ROAD_ACCIDENT":
            return { label: "Medium", cls: "medium" };
        default:
            return { label: "Normal", cls: "normal" };
    }
}

function getTimelineStage(status: IncidentStatus): number {
    switch (status) {
        case "REPORTED":
            return 0;
        case "UNDER_REVIEW":
        case "VERIFIED":
            return 1;
        case "ASSIGNED":
        case "IN_PROGRESS":
            return 2;
        case "RESOLVED":
            return 3;
        default:
            return 0;
    }
}

function haversineMeters(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
): number {
    const R = 6371000;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function DispatcherDashboard() {
    const { user, logout } = useAuth();

    const [section, setSection] = useState<NavSection>("overview");
    const [incidents, setIncidents] = useState<Incident[]>([]);
    const [duplicates, setDuplicates] = useState<Incident[]>([]);
    const [teams, setTeams] = useState<ResponseTeamMember[]>([]);
    const [detailIncidentId, setDetailIncidentId] = useState<string | null>(null);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionMessage, setActionMessage] = useState("");
    const [busyId, setBusyId] = useState<string | null>(null);

    const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedTeamId, setSelectedTeamId] = useState<string>("");

    const loadAll = useCallback(async () => {
        setError("");
        try {
            const [incRes, dupRes, teamsRes] = await Promise.all([
                getIncidents(),
                getPossibleDuplicates(),
                getResponseTeams()
            ]);
            setIncidents(incRes.data || []);
            setDuplicates(dupRes.data || []);
            setTeams(teamsRes.data || []);
        } catch (err: unknown) {
            setError(getErrorMessage(err, "Failed to load dispatcher data."));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let ignore = false;

        async function fetchInitial() {
            try {
                const [incRes, dupRes, teamsRes] = await Promise.all([
                    getIncidents(),
                    getPossibleDuplicates(),
                    getResponseTeams()
                ]);
                if (!ignore) {
                    setIncidents(incRes.data || []);
                    setDuplicates(dupRes.data || []);
                    setTeams(teamsRes.data || []);
                }
            } catch (err: unknown) {
                if (!ignore) {
                    setError(
                        getErrorMessage(err, "Failed to load dispatcher data.")
                    );
                }
            } finally {
                if (!ignore) {
                    setLoading(false);
                }
            }
        }

        fetchInitial();
        return () => {
            ignore = true;
        };
    }, []);

    const handleStatusChange = async (id: string, nextStatus: IncidentStatus) => {
        setBusyId(id);
        setError("");
        setActionMessage("");
        try {
            await updateIncidentStatus(id, nextStatus);
            setActionMessage(
                `Incident updated to ${nextStatus.replaceAll("_", " ")}.`
            );
            await loadAll();
        } catch (err: unknown) {
            setError(getErrorMessage(err, "Failed to update status."));
        } finally {
            setBusyId(null);
        }
    };

    const handleAssignTeam = async (incidentId: string, teamIdOverride?: string) => {
        const teamId = (teamIdOverride || selectedTeamId).trim();
        if (!teamId) {
            setError("Select a response team to assign.");
            return;
        }

        setBusyId(incidentId);
        setError("");
        setActionMessage("");
        try {
            await assignResponseTeam(incidentId, teamId);
            setActionMessage("Response team assigned successfully.");
            setSelectedTeamId("");
            await loadAll();
        } catch (err: unknown) {
            setError(getErrorMessage(err, "Failed to assign response team."));
        } finally {
            setBusyId(null);
        }
    };

    const handleConfirmDuplicate = async (
        id: string,
        originalIncident: string | Incident | null | undefined
    ) => {
        const originalId =
            typeof originalIncident === "string"
                ? originalIncident
                : originalIncident?._id;
        if (!originalId) {
            setError("Original incident reference is missing.");
            return;
        }

        setBusyId(id);
        setError("");
        setActionMessage("");
        try {
            await confirmDuplicate(id, originalId);
            setActionMessage("Duplicate confirmed.");
            await loadAll();
        } catch (err: unknown) {
            setError(getErrorMessage(err, "Failed to confirm duplicate."));
        } finally {
            setBusyId(null);
        }
    };

    const handleMarkNotDuplicate = async (id: string) => {
        setBusyId(id);
        setError("");
        setActionMessage("");
        try {
            await markNotDuplicate(id);
            setActionMessage("Marked as not a duplicate.");
            await loadAll();
        } catch (err: unknown) {
            setError(getErrorMessage(err, "Failed to update duplicate status."));
        } finally {
            setBusyId(null);
        }
    };

    const exportCsv = () => {
        const headers = [
            "Title",
            "Category",
            "Status",
            "Latitude",
            "Longitude",
            "CreatedAt"
        ];
        const rows = incidents.map((i) => [
            `"${i.title.replaceAll('"', '""')}"`,
            i.category,
            i.status,
            i.location?.latitude ?? "",
            i.location?.longitude ?? "",
            i.createdAt ?? ""
        ]);
        const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "rescuenet-incidents-report.csv";
        link.click();
        URL.revokeObjectURL(url);
    };

    const metrics = useMemo(() => {
        const total = incidents.length;
        const needsTriage = incidents.filter((i) =>
            ["REPORTED", "UNDER_REVIEW"].includes(i.status)
        ).length;
        const readyToAssign = incidents.filter((i) => i.status === "VERIFIED").length;
        const resolved = incidents.filter((i) => i.status === "RESOLVED").length;
        const availTeams = teams.filter((t) => t.available).length;
        const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

        const byCategory = (
            [
                "FIRE",
                "MEDICAL",
                "ROAD_ACCIDENT",
                "CRIME",
                "NATURAL_DISASTER",
                "OTHER"
            ] as IncidentCategory[]
        ).map((cat) => ({
            category: cat,
            count: incidents.filter((i) => i.category === cat).length
        }));

        return {
            total,
            needsTriage,
            readyToAssign,
            resolved,
            availTeams,
            resolutionRate,
            byCategory
        };
    }, [incidents, teams]);

    const filteredQueue = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return incidents.filter((i) => {
            if (statusFilter !== "ALL" && i.status !== statusFilter) {
                return false;
            }
            if (!q) return true;
            return (
                i.title.toLowerCase().includes(q) ||
                i.description?.toLowerCase().includes(q) ||
                i.category.toLowerCase().includes(q)
            );
        });
    }, [incidents, statusFilter, searchQuery]);

    const detailIncident = useMemo(
        () => incidents.find((i) => i._id === detailIncidentId) || null,
        [incidents, detailIncidentId]
    );

    const nearbyCorroboration = useMemo(() => {
        if (!detailIncident?.location) return [];
        const { latitude, longitude } = detailIncident.location;
        return incidents.filter((other) => {
            if (other._id === detailIncident._id || !other.location) return false;
            return (
                haversineMeters(
                    latitude,
                    longitude,
                    other.location.latitude,
                    other.location.longitude
                ) <= 1000
            );
        });
    }, [detailIncident, incidents]);

    const sectionTitle: Record<NavSection, string> = {
        overview: "Dispatch Overview",
        queue: "Incident Queue",
        duplicates: "Duplicate Review",
        teams: "Response Teams",
        map: "Live Operations Map",
        reports: "Operational Reports"
    };

    const userInitial = (user?.name?.trim()?.[0] || "D").toUpperCase();

    return (
        <div className="disp-shell">
            {/* 1. Navigation Sidebar */}
            <aside className="disp-sidebar">
                <div className="disp-sidebar-top">
                    <div className="disp-brand">
                        <div className="disp-brand-mark" aria-hidden="true">
                            <ShieldAlertIcon size={17} />
                        </div>
                        <div>
                            <div className="disp-brand-title">RescueNet</div>
                            <div className="disp-brand-sub">Dispatch Console</div>
                        </div>
                    </div>

                    <nav className="disp-nav" aria-label="Dispatcher navigation">
                        <button
                            type="button"
                            className={`disp-nav-item ${
                                section === "overview" ? "active" : ""
                            }`}
                            onClick={() => setSection("overview")}
                        >
                            <span className="disp-nav-left">
                                <GridIcon size={16} />
                                <span>Overview</span>
                            </span>
                        </button>

                        <button
                            type="button"
                            className={`disp-nav-item ${
                                section === "queue" ? "active" : ""
                            }`}
                            onClick={() => setSection("queue")}
                        >
                            <span className="disp-nav-left">
                                <LayersIcon size={16} />
                                <span>Incident Queue</span>
                            </span>
                            <span className="disp-nav-badge">{incidents.length}</span>
                        </button>

                        <button
                            type="button"
                            className={`disp-nav-item ${
                                section === "duplicates" ? "active" : ""
                            }`}
                            onClick={() => setSection("duplicates")}
                        >
                            <span className="disp-nav-left">
                                <ActivityIcon size={16} />
                                <span>Duplicate Review</span>
                            </span>
                            {duplicates.length > 0 && (
                                <span className="disp-nav-badge alert">
                                    {duplicates.length}
                                </span>
                            )}
                        </button>

                        <button
                            type="button"
                            className={`disp-nav-item ${
                                section === "teams" ? "active" : ""
                            }`}
                            onClick={() => setSection("teams")}
                        >
                            <span className="disp-nav-left">
                                <ShieldAlertIcon size={16} />
                                <span>Response Teams</span>
                            </span>
                            <span className="disp-nav-badge">{teams.length}</span>
                        </button>

                        <button
                            type="button"
                            className={`disp-nav-item ${
                                section === "map" ? "active" : ""
                            }`}
                            onClick={() => setSection("map")}
                        >
                            <span className="disp-nav-left">
                                <MapPinIcon size={16} />
                                <span>Map</span>
                            </span>
                        </button>

                        <button
                            type="button"
                            className={`disp-nav-item ${
                                section === "reports" ? "active" : ""
                            }`}
                            onClick={() => setSection("reports")}
                        >
                            <span className="disp-nav-left">
                                <FileTextIcon size={16} />
                                <span>Reports</span>
                            </span>
                        </button>
                    </nav>
                </div>

                <div className="disp-sidebar-foot">
                    <div className="sidebar-user">
                        <div
                            className="sidebar-user-avatar"
                            style={{ background: "#ea580c" }}
                        >
                            {userInitial}
                        </div>
                        <div className="sidebar-user-info">
                            <div className="sidebar-user-name">{user?.name}</div>
                            <div className="sidebar-user-role">DISPATCHER</div>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="sidebar-logout-btn"
                        onClick={logout}
                    >
                        Sign Out
                    </button>
                </div>
            </aside>

            {/* Main Workspace */}
            <main className="disp-main">
                <header className="disp-header">
                    <h1 className="disp-header-title">{sectionTitle[section]}</h1>
                    <div className="disp-header-actions">
                        <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={loadAll}
                            disabled={loading}
                        >
                            <RefreshIcon size={13} />
                            Refresh
                        </button>
                    </div>
                </header>

                <div
                    className={`disp-content ${
                        section === "map" ? "map-mode" : ""
                    }`}
                >
                    {error && section !== "map" && (
                        <div className="alert alert-error" style={{ marginBottom: 16 }}>
                            {error}
                        </div>
                    )}
                    {actionMessage && section !== "map" && (
                        <div className="alert alert-success" style={{ marginBottom: 16 }}>
                            {actionMessage}
                        </div>
                    )}

                    {/* 2. Dashboard Overview */}
                    {section === "overview" && (
                        <>
                            <div className="kpi-grid">
                                <div className="kpi-card">
                                    <div className="kpi-top">
                                        <div className="kpi-icon">
                                            <ActivityIcon size={18} />
                                        </div>
                                        <span className="kpi-trend warn">
                                            {metrics.needsTriage} pending
                                        </span>
                                    </div>
                                    <div className="kpi-val">{metrics.total}</div>
                                    <div className="kpi-lbl">Total Incidents</div>
                                </div>

                                <div className="kpi-card">
                                    <div className="kpi-top">
                                        <div className="kpi-icon amber">
                                            <LayersIcon size={18} />
                                        </div>
                                        <span className="kpi-trend warn">
                                            Triage Queue
                                        </span>
                                    </div>
                                    <div className="kpi-val">{metrics.needsTriage}</div>
                                    <div className="kpi-lbl">Needs Review</div>
                                </div>

                                <div className="kpi-card">
                                    <div className="kpi-top">
                                        <div className="kpi-icon blue">
                                            <ShieldAlertIcon size={18} />
                                        </div>
                                        <span className="kpi-trend up">
                                            {metrics.availTeams} available
                                        </span>
                                    </div>
                                    <div className="kpi-val">
                                        {metrics.readyToAssign}
                                    </div>
                                    <div className="kpi-lbl">Ready to Assign</div>
                                </div>

                                <div className="kpi-card">
                                    <div className="kpi-top">
                                        <div className="kpi-icon green">
                                            <ChartIcon size={18} />
                                        </div>
                                        <span className="kpi-trend up">
                                            {metrics.resolutionRate}% rate
                                        </span>
                                    </div>
                                    <div className="kpi-val">{metrics.resolved}</div>
                                    <div className="kpi-lbl">Resolved Cases</div>
                                </div>
                            </div>

                            <div className="overview-split">
                                <section className="disp-card">
                                    <div className="disp-card-head">
                                        <h3>Recent Triage Queue</h3>
                                        <button
                                            type="button"
                                            className="btn btn-outline btn-sm"
                                            onClick={() => setSection("queue")}
                                        >
                                            Open Full Queue
                                        </button>
                                    </div>

                                    {incidents.slice(0, 5).length === 0 ? (
                                        <div className="empty-state">
                                            No incidents reported yet.
                                        </div>
                                    ) : (
                                        <div className="incident-grid">
                                            {incidents.slice(0, 5).map((inc) => {
                                                const prio = getPriority(inc.category);
                                                return (
                                                    <div
                                                        key={inc._id}
                                                        className="incident-item"
                                                        style={{ cursor: "pointer" }}
                                                        onClick={() =>
                                                            setDetailIncidentId(inc._id)
                                                        }
                                                    >
                                                        <div className="incident-item-top">
                                                            <span className="incident-item-title">
                                                                {inc.title}
                                                            </span>
                                                            <span
                                                                className={`status-badge ${inc.status.toLowerCase()}`}
                                                            >
                                                                {inc.status.replaceAll(
                                                                    "_",
                                                                    " "
                                                                )}
                                                            </span>
                                                        </div>
                                                        <div className="incident-meta">
                                                            <span
                                                                className={`priority-pill ${prio.cls}`}
                                                            >
                                                                {prio.label}
                                                            </span>
                                                            <span>
                                                                {inc.category.replaceAll(
                                                                    "_",
                                                                    " "
                                                                )}
                                                            </span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </section>

                                <section className="disp-card">
                                    <div className="disp-card-head">
                                        <h3>Incidents by Category</h3>
                                    </div>
                                    <div className="cat-bars">
                                        {metrics.byCategory.map((row) => {
                                            const pct =
                                                metrics.total > 0
                                                    ? Math.round(
                                                          (row.count / metrics.total) *
                                                              100
                                                      )
                                                    : 0;
                                            return (
                                                <div
                                                    key={row.category}
                                                    className="cat-bar-row"
                                                >
                                                    <div className="cat-bar-meta">
                                                        <span>
                                                            {row.category.replaceAll(
                                                                "_",
                                                                " "
                                                            )}
                                                        </span>
                                                        <span>
                                                            {row.count} ({pct}%)
                                                        </span>
                                                    </div>
                                                    <div className="cat-bar-track">
                                                        <div
                                                            className="cat-bar-fill"
                                                            style={{ width: `${pct}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </section>
                            </div>
                        </>
                    )}

                    {/* 3. Professional Incident Queue Table */}
                    {section === "queue" && (
                        <>
                            <div className="queue-toolbar">
                                <div className="filter-tabs" style={{ marginBottom: 0 }}>
                                    {(
                                        [
                                            "ALL",
                                            "REPORTED",
                                            "UNDER_REVIEW",
                                            "VERIFIED",
                                            "ASSIGNED",
                                            "IN_PROGRESS",
                                            "RESOLVED",
                                            "REJECTED"
                                        ] as StatusFilter[]
                                    ).map((st) => (
                                        <button
                                            key={st}
                                            type="button"
                                            className={`filter-tab ${
                                                statusFilter === st ? "active" : ""
                                            }`}
                                            onClick={() => setStatusFilter(st)}
                                        >
                                            {st === "ALL"
                                                ? "All"
                                                : st.replaceAll("_", " ")}
                                        </button>
                                    ))}
                                </div>

                                <input
                                    type="search"
                                    placeholder="Search queue..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    style={{
                                        padding: "7px 12px",
                                        border: "1px solid #cbd5e1",
                                        borderRadius: 999,
                                        fontSize: 13,
                                        minWidth: 210
                                    }}
                                />
                            </div>

                            <div className="queue-table-wrap">
                                <table className="queue-table">
                                    <thead>
                                        <tr>
                                            <th>Incident</th>
                                            <th>Priority</th>
                                            <th>Category</th>
                                            <th>Location</th>
                                            <th>Time</th>
                                            <th>Status</th>
                                            <th>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredQueue.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={7}
                                                    style={{
                                                        textAlign: "center",
                                                        padding: 32,
                                                        color: "#64748b"
                                                    }}
                                                >
                                                    No incidents match your filter.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredQueue.map((inc) => {
                                                const prio = getPriority(inc.category);
                                                const date = inc.createdAt
                                                    ? new Date(inc.createdAt)
                                                    : null;
                                                const timeStr =
                                                    date && !Number.isNaN(date.getTime())
                                                        ? date.toLocaleString()
                                                        : "—";
                                                return (
                                                    <tr
                                                        key={inc._id}
                                                        className="queue-row"
                                                        onClick={() =>
                                                            setDetailIncidentId(inc._id)
                                                        }
                                                    >
                                                        <td>
                                                            <strong
                                                                style={{ color: "#0f172a" }}
                                                            >
                                                                {inc.title}
                                                            </strong>
                                                        </td>
                                                        <td>
                                                            <span
                                                                className={`priority-pill ${prio.cls}`}
                                                            >
                                                                {prio.label}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            {inc.category.replaceAll(
                                                                "_",
                                                                " "
                                                            )}
                                                        </td>
                                                        <td style={{ fontSize: 12 }}>
                                                            {inc.location
                                                                ? `${inc.location.latitude.toFixed(3)}, ${inc.location.longitude.toFixed(3)}`
                                                                : "—"}
                                                        </td>
                                                        <td style={{ fontSize: 12 }}>
                                                            {timeStr}
                                                        </td>
                                                        <td>
                                                            <span
                                                                className={`status-badge ${inc.status.toLowerCase()}`}
                                                            >
                                                                {inc.status.replaceAll(
                                                                    "_",
                                                                    " "
                                                                )}
                                                            </span>
                                                        </td>
                                                        <td
                                                            onClick={(e) =>
                                                                e.stopPropagation()
                                                            }
                                                        >
                                                            {inc.status === "REPORTED" ? (
                                                                <button
                                                                    type="button"
                                                                    className="btn btn-primary btn-sm"
                                                                    disabled={
                                                                        busyId === inc._id
                                                                    }
                                                                    onClick={() =>
                                                                        handleStatusChange(
                                                                            inc._id,
                                                                            "UNDER_REVIEW"
                                                                        )
                                                                    }
                                                                >
                                                                    Start Review
                                                                </button>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    className="btn btn-outline btn-sm"
                                                                    onClick={() =>
                                                                        setDetailIncidentId(
                                                                            inc._id
                                                                        )
                                                                    }
                                                                >
                                                                    Details
                                                                </button>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}

                    {/* 5. Dedicated Duplicate Comparison Screen */}
                    {section === "duplicates" && (
                        <>
                            {duplicates.length === 0 ? (
                                <div className="empty-state">
                                    No pending duplicate reports to compare.
                                </div>
                            ) : (
                                <div className="dup-compare-list">
                                    {duplicates.map((dup) => {
                                        const orig =
                                            typeof dup.possibleDuplicateOf === "object"
                                                ? dup.possibleDuplicateOf
                                                : null;

                                        return (
                                            <article
                                                key={dup._id}
                                                className="dup-pair-card"
                                            >
                                                <div className="dup-pair-grid">
                                                    <div className="dup-side-box incoming">
                                                        <div className="dup-side-label">
                                                            Incoming Flagged Report
                                                        </div>
                                                        <h4
                                                            style={{
                                                                marginBottom: 6,
                                                                fontSize: 15
                                                            }}
                                                        >
                                                            {dup.title}
                                                        </h4>
                                                        <p
                                                            style={{
                                                                fontSize: 13,
                                                                color: "#475569",
                                                                marginBottom: 8
                                                            }}
                                                        >
                                                            {dup.description}
                                                        </p>
                                                        <div className="incident-meta">
                                                            <span>
                                                                {dup.category.replaceAll(
                                                                    "_",
                                                                    " "
                                                                )}
                                                            </span>
                                                            {dup.location && (
                                                                <span>
                                                                    {dup.location.latitude.toFixed(
                                                                        4
                                                                    )}
                                                                    ,{" "}
                                                                    {dup.location.longitude.toFixed(
                                                                        4
                                                                    )}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="dup-side-box">
                                                        <div className="dup-side-label">
                                                            Matched Original Incident
                                                        </div>
                                                        {orig ? (
                                                            <>
                                                                <h4
                                                                    style={{
                                                                        marginBottom: 6,
                                                                        fontSize: 15
                                                                    }}
                                                                >
                                                                    {orig.title}
                                                                </h4>
                                                                <p
                                                                    style={{
                                                                        fontSize: 13,
                                                                        color: "#475569",
                                                                        marginBottom: 8
                                                                    }}
                                                                >
                                                                    {orig.description}
                                                                </p>
                                                                <div className="incident-meta">
                                                                    <span>
                                                                        {orig.status.replaceAll(
                                                                            "_",
                                                                            " "
                                                                        )}
                                                                    </span>
                                                                    {orig.location && (
                                                                        <span>
                                                                            {orig.location.latitude.toFixed(
                                                                                4
                                                                            )}
                                                                            ,{" "}
                                                                            {orig.location.longitude.toFixed(
                                                                                4
                                                                            )}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </>
                                                        ) : (
                                                            <p
                                                                style={{
                                                                    fontSize: 13,
                                                                    color: "#64748b"
                                                                }}
                                                            >
                                                                Original incident reference
                                                                unavailable.
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>

                                                <div
                                                    style={{
                                                        display: "flex",
                                                        gap: 10,
                                                        justifyContent: "flex-end"
                                                    }}
                                                >
                                                    <button
                                                        type="button"
                                                        className="btn btn-outline btn-sm"
                                                        disabled={busyId === dup._id}
                                                        onClick={() =>
                                                            handleMarkNotDuplicate(
                                                                dup._id
                                                            )
                                                        }
                                                    >
                                                        Mark Not Duplicate
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn btn-primary btn-sm"
                                                        disabled={busyId === dup._id}
                                                        onClick={() =>
                                                            handleConfirmDuplicate(
                                                                dup._id,
                                                                dup.possibleDuplicateOf
                                                            )
                                                        }
                                                    >
                                                        Confirm Duplicate
                                                    </button>
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>
                            )}
                        </>
                    )}

                    {/* 7. Response Teams Overview */}
                    {section === "teams" && (
                        <div className="kpi-grid">
                            {teams.length === 0 ? (
                                <div className="empty-state">
                                    No response teams registered.
                                </div>
                            ) : (
                                teams.map((team) => (
                                    <div key={team._id} className="disp-card">
                                        <div className="disp-card-head">
                                            <h3>{team.name}</h3>
                                            <span
                                                className={`team-avail-pill ${
                                                    team.available ? "avail" : "busy"
                                                }`}
                                            >
                                                {team.available
                                                    ? "Available"
                                                    : `Busy (${team.activeAssignments})`}
                                            </span>
                                        </div>
                                        <p
                                            style={{
                                                fontSize: 13,
                                                color: "#64748b",
                                                marginBottom: 8
                                            }}
                                        >
                                            {team.email}
                                        </p>
                                        <div style={{ fontSize: 12, color: "#475569" }}>
                                            Active Assignments:{" "}
                                            <strong>{team.activeAssignments}</strong>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    {/* 6. Live Map (Emergencies + Response Team Positions) */}
                    {section === "map" && (
                        <div style={{ width: "100%", height: "100%", position: "relative" }}>
                            <div className="map-legend-pill">
                                <span>
                                    <span
                                        className="legend-dot"
                                        style={{ background: "#ea580c" }}
                                    />
                                    Emergency Incident
                                </span>
                                <span>
                                    <span
                                        className="legend-sq"
                                        style={{ background: "#0f766e" }}
                                    />
                                    Available Unit
                                </span>
                                <span>
                                    <span
                                        className="legend-sq"
                                        style={{ background: "#2563eb" }}
                                    />
                                    Busy Unit
                                </span>
                            </div>

                            <IncidentMap
                                incidents={incidents}
                                teams={teams}
                                selectedIncidentId={detailIncidentId}
                                onSelectIncident={(id) => setDetailIncidentId(id)}
                            />
                        </div>
                    )}

                    {/* Reports View */}
                    {section === "reports" && (
                        <div className="disp-card">
                            <div className="disp-card-head">
                                <h3>Incident Summary &amp; Export</h3>
                                <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={exportCsv}
                                >
                                    Export CSV ({incidents.length})
                                </button>
                            </div>
                            <p
                                style={{
                                    fontSize: 13.5,
                                    color: "#475569",
                                    marginBottom: 16
                                }}
                            >
                                Download a full CSV snapshot of all reported incidents,
                                coordinates, categories, and current triage statuses.
                            </p>
                            <div className="stats-row">
                                <div className="stat-card">
                                    <div className="stat-label">Total Logged</div>
                                    <div className="stat-value">{metrics.total}</div>
                                </div>
                                <div className="stat-card">
                                    <div className="stat-label">Resolution Rate</div>
                                    <div className="stat-value">
                                        {metrics.resolutionRate}%
                                    </div>
                                </div>
                                <div className="stat-card">
                                    <div className="stat-label">Active Units</div>
                                    <div className="stat-value">{teams.length}</div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </main>

            {/* 4. Incident Details Slide-Over + 7. Polished Assignment Interface */}
            {detailIncident && (
                <div
                    className="drawer-backdrop"
                    onClick={() => setDetailIncidentId(null)}
                >
                    <aside
                        className="detail-drawer"
                        onClick={(e) => e.stopPropagation()}
                        aria-label="Incident Details"
                    >
                        <div className="detail-drawer-head">
                            <div>
                                <h2 style={{ fontSize: 16, fontWeight: 800 }}>
                                    {detailIncident.title}
                                </h2>
                                <span
                                    className={`status-badge ${detailIncident.status.toLowerCase()}`}
                                    style={{ marginTop: 4 }}
                                >
                                    {detailIncident.status.replaceAll("_", " ")}
                                </span>
                            </div>
                            <button
                                type="button"
                                className="panel-close-btn"
                                onClick={() => setDetailIncidentId(null)}
                                aria-label="Close details"
                            >
                                &times;
                            </button>
                        </div>

                        <div className="detail-drawer-body">
                            {error && <div className="alert alert-error">{error}</div>}
                            {actionMessage && (
                                <div className="alert alert-success">{actionMessage}</div>
                            )}

                            <div>
                                <h4
                                    style={{
                                        fontSize: 12,
                                        textTransform: "uppercase",
                                        color: "#64748b",
                                        marginBottom: 6
                                    }}
                                >
                                    Description
                                </h4>
                                <p style={{ fontSize: 13.5, color: "#334155" }}>
                                    {detailIncident.description}
                                </p>
                            </div>

                            <div className="details-card">
                                <div className="details-kv">
                                    <span>Reporter</span>
                                    <strong>
                                        {typeof detailIncident.reportedBy === "object"
                                            ? `${detailIncident.reportedBy.name} (${detailIncident.reportedBy.email})`
                                            : "Verified Citizen"}
                                    </strong>
                                </div>
                                <div className="details-kv">
                                    <span>Nearby Reports (&le;1 km)</span>
                                    <strong
                                        style={{
                                            color:
                                                nearbyCorroboration.length > 0
                                                    ? "#059669"
                                                    : "#64748b"
                                        }}
                                    >
                                        {nearbyCorroboration.length > 0
                                            ? `${nearbyCorroboration.length} corroborating`
                                            : "None nearby"}
                                    </strong>
                                </div>
                                <div className="details-kv">
                                    <span>Category</span>
                                    <strong>
                                        {detailIncident.category.replaceAll("_", " ")}
                                    </strong>
                                </div>
                                {detailIncident.location && (
                                    <div className="details-kv">
                                        <span>Location</span>
                                        <a
                                            href={`https://www.google.com/maps?q=${detailIncident.location.latitude},${detailIncident.location.longitude}`}
                                            target="_blank"
                                            rel="noreferrer"
                                            style={{
                                                color: "#ea580c",
                                                fontWeight: 600,
                                                textDecoration: "none"
                                            }}
                                        >
                                            {detailIncident.location.latitude.toFixed(4)}
                                            ,{" "}
                                            {detailIncident.location.longitude.toFixed(4)}
                                        </a>
                                    </div>
                                )}
                            </div>

                            {detailIncident.evidenceImage && (
                                <div>
                                    <h4
                                        style={{
                                            fontSize: 12,
                                            textTransform: "uppercase",
                                            color: "#64748b",
                                            marginBottom: 6
                                        }}
                                    >
                                        Photo Evidence
                                    </h4>
                                    <img
                                        src={detailIncident.evidenceImage}
                                        alt={`Evidence for ${detailIncident.title}`}
                                        style={{
                                            width: "100%",
                                            maxHeight: 220,
                                            objectFit: "cover",
                                            borderRadius: 10,
                                            border: "1px solid #e2e8f0"
                                        }}
                                    />
                                </div>
                            )}

                            <div>
                                <h4
                                    style={{
                                        fontSize: 12,
                                        textTransform: "uppercase",
                                        color: "#64748b",
                                        marginBottom: 10
                                    }}
                                >
                                    History &amp; Timeline
                                </h4>
                                <div className="timeline-list">
                                    {(
                                        [
                                            "Alert Received",
                                            "Dispatcher Review",
                                            "Response Team Dispatched",
                                            "Incident Resolved"
                                        ] as const
                                    ).map((step, idx) => {
                                        const stage = getTimelineStage(
                                            detailIncident.status
                                        );
                                        const cls =
                                            detailIncident.status === "RESOLVED"
                                                ? "resolved"
                                                : idx < stage
                                                  ? "done"
                                                  : idx === stage
                                                    ? "current"
                                                    : "";
                                        return (
                                            <div
                                                key={step}
                                                className={`timeline-step ${cls}`}
                                            >
                                                <span className="timeline-dot" />
                                                <div className="timeline-step-title">
                                                    {step}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <div
                                style={{
                                    borderTop: "1px solid #e2e8f0",
                                    paddingTop: 14,
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 10
                                }}
                            >
                                <h4
                                    style={{
                                        fontSize: 12,
                                        textTransform: "uppercase",
                                        color: "#64748b"
                                    }}
                                >
                                    Available Actions
                                </h4>

                                {detailIncident.status === "REPORTED" && (
                                    <button
                                        type="button"
                                        className="btn btn-primary"
                                        disabled={busyId === detailIncident._id}
                                        onClick={() =>
                                            handleStatusChange(
                                                detailIncident._id,
                                                "UNDER_REVIEW"
                                            )
                                        }
                                    >
                                        Start Review
                                    </button>
                                )}

                                {detailIncident.status === "UNDER_REVIEW" && (
                                    <div style={{ display: "flex", gap: 8 }}>
                                        <button
                                            type="button"
                                            className="btn btn-primary"
                                            style={{ flex: 1 }}
                                            disabled={busyId === detailIncident._id}
                                            onClick={() =>
                                                handleStatusChange(
                                                    detailIncident._id,
                                                    "VERIFIED"
                                                )
                                            }
                                        >
                                            Verify
                                        </button>
                                        <button
                                            type="button"
                                            className="btn btn-danger-outline"
                                            disabled={busyId === detailIncident._id}
                                            onClick={() =>
                                                handleStatusChange(
                                                    detailIncident._id,
                                                    "REJECTED"
                                                )
                                            }
                                        >
                                            Reject
                                        </button>
                                    </div>
                                )}

                                {detailIncident.status === "VERIFIED" &&
                                    detailIncident.duplicateStatus !== "CONFIRMED" && (
                                        <>
                                            <div className="team-select-list">
                                                {teams.map((team) => (
                                                    <button
                                                        key={team._id}
                                                        type="button"
                                                        className={`team-option-card ${
                                                            selectedTeamId === team._id
                                                                ? "selected"
                                                                : ""
                                                        }`}
                                                        onClick={() =>
                                                            setSelectedTeamId(team._id)
                                                        }
                                                    >
                                                        <div>
                                                            <strong
                                                                style={{
                                                                    fontSize: 13,
                                                                    display: "block"
                                                                }}
                                                            >
                                                                {team.name}
                                                            </strong>
                                                            <span
                                                                style={{
                                                                    fontSize: 11.5,
                                                                    color: "#64748b"
                                                                }}
                                                            >
                                                                {team.email}
                                                            </span>
                                                        </div>
                                                        <span
                                                            className={`team-avail-pill ${
                                                                team.available
                                                                    ? "avail"
                                                                    : "busy"
                                                            }`}
                                                        >
                                                            {team.available
                                                                ? "Available"
                                                                : `Busy · ${team.activeAssignments}`}
                                                        </span>
                                                    </button>
                                                ))}
                                            </div>
                                            <button
                                                type="button"
                                                className="btn btn-primary"
                                                disabled={
                                                    busyId === detailIncident._id ||
                                                    !selectedTeamId
                                                }
                                                onClick={() =>
                                                    handleAssignTeam(detailIncident._id)
                                                }
                                            >
                                                Assign Team
                                            </button>
                                        </>
                                    )}
                            </div>
                        </div>
                    </aside>
                </div>
            )}
        </div>
    );
}

export default DispatcherDashboard;
