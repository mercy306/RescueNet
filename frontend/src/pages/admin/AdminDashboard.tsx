import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
    ActivityIcon,
    ChartIcon,
    FileTextIcon,
    GridIcon,
    MapPinIcon,
    RefreshIcon,
    ShieldAlertIcon
} from "../../components/Icons";
import IncidentMap from "../../components/IncidentMap";
import { useAuth } from "../../hooks/useAuth";
import {
    promoteToDispatcher,
    promoteToResponseTeam
} from "../../services/auth.service";
import {
    deleteIncident,
    getIncidents,
    type Incident,
    type IncidentStatus
} from "../../services/incident.service";
import { getErrorMessage } from "../../utils/error";
import "../../styles/dashboard.css";
import "../citizen/CitizenDashboard.css";

type AdminTab = "incidents" | "promote";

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

function AdminDashboard() {
    const { user, logout } = useAuth();

    const [activeTab, setActiveTab] = useState<AdminTab>("incidents");
    const [incidents, setIncidents] = useState<Incident[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionMessage, setActionMessage] = useState("");
    const [busyId, setBusyId] = useState<string | null>(null);

    const [userIdInput, setUserIdInput] = useState("");
    const [targetRole, setTargetRole] = useState<"DISPATCHER" | "RESPONSE_TEAM">(
        "DISPATCHER"
    );
    const [promoting, setPromoting] = useState(false);

    const loadIncidents = useCallback(async () => {
        setError("");
        try {
            const response = await getIncidents();
            const list = response.data || [];
            setIncidents(list);
            setSelectedId((prev) => prev || list[0]?._id || null);
        } catch (err: unknown) {
            setError(getErrorMessage(err, "Failed to load incidents."));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let ignore = false;

        async function fetchInitial() {
            try {
                const response = await getIncidents();
                if (!ignore) {
                    const list = response.data || [];
                    setIncidents(list);
                    if (list[0]?._id) {
                        setSelectedId(list[0]._id);
                    }
                }
            } catch (err: unknown) {
                if (!ignore) {
                    setError(getErrorMessage(err, "Failed to load incidents."));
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

    const handlePromote = async (e: FormEvent) => {
        e.preventDefault();
        const trimmed = userIdInput.trim();
        if (!trimmed) return;

        setPromoting(true);
        setError("");
        setActionMessage("");
        try {
            const res =
                targetRole === "DISPATCHER"
                    ? await promoteToDispatcher(trimmed)
                    : await promoteToResponseTeam(trimmed);
            setActionMessage(
                res.message ||
                    `User promoted to ${targetRole.replaceAll("_", " ")}.`
            );
            setUserIdInput("");
        } catch (err: unknown) {
            setError(getErrorMessage(err, "Failed to promote user."));
        } finally {
            setPromoting(false);
        }
    };

    const handleDelete = async (id: string) => {
        setBusyId(id);
        setError("");
        setActionMessage("");
        try {
            await deleteIncident(id);
            setIncidents((prev) => {
                const next = prev.filter((item) => item._id !== id);
                if (selectedId === id) {
                    setSelectedId(next[0]?._id || null);
                }
                return next;
            });
            setActionMessage("Incident removed.");
        } catch (err: unknown) {
            setError(getErrorMessage(err, "Failed to delete incident."));
        } finally {
            setBusyId(null);
        }
    };

    const activeCount = useMemo(
        () =>
            incidents.filter((i) => !["RESOLVED", "REJECTED"].includes(i.status))
                .length,
        [incidents]
    );

    const selectedIncident = useMemo(() => {
        return (
            incidents.find((i) => i._id === selectedId) ||
            incidents[0] ||
            null
        );
    }, [incidents, selectedId]);

    const userInitial = (user?.name?.trim()?.[0] || "A").toUpperCase();
    const timelineStage = selectedIncident
        ? getTimelineStage(selectedIncident.status)
        : 0;

    return (
        <div className="dispatch-shell">
            {/* Top Bar */}
            <header className="dispatch-topbar">
                <div className="dispatch-brand">
                    <div className="dispatch-logo" aria-hidden="true">
                        <ShieldAlertIcon size={17} />
                    </div>
                    <span className="dispatch-brand-title">RescueNet Admin</span>
                </div>

                <div className="dispatch-top-actions">
                    <button
                        type="button"
                        className="bell-btn"
                        onClick={loadIncidents}
                        title="Refresh"
                        aria-label="Refresh"
                    >
                        <ActivityIcon size={15} />
                        <span className="bell-count">{activeCount}</span>
                    </button>

                    <div className="top-user-chip">
                        <span className="top-user-dot" aria-hidden="true">
                            {userInitial}
                        </span>
                        <span>{user?.name}</span>
                    </div>

                    <button
                        type="button"
                        className="top-signout-btn"
                        onClick={logout}
                    >
                        Sign Out
                    </button>
                </div>
            </header>

            {/* Sub-Navigation Tab Bar */}
            <div className="dispatch-subnav">
                <nav className="subnav-tabs" aria-label="Admin tabs">
                    <button
                        type="button"
                        className={`subnav-tab ${
                            activeTab === "incidents" ? "active" : ""
                        }`}
                        onClick={() => setActiveTab("incidents")}
                    >
                        All Incidents ({incidents.length})
                    </button>
                    <button
                        type="button"
                        className={`subnav-tab ${
                            activeTab === "promote" ? "active" : ""
                        }`}
                        onClick={() => setActiveTab("promote")}
                    >
                        Role Promotion
                    </button>
                </nav>
            </div>

            {/* 4-Zone Body */}
            <div className="dispatch-body">
                <aside className="icon-rail" aria-label="Admin tools">
                    <div className="rail-group">
                        <button
                            type="button"
                            className={`rail-btn ${
                                activeTab === "incidents" ? "active" : ""
                            }`}
                            title="All Incidents"
                            onClick={() => setActiveTab("incidents")}
                        >
                            <GridIcon size={17} />
                        </button>
                        <button
                            type="button"
                            className={`rail-btn ${
                                activeTab === "promote" ? "active" : ""
                            }`}
                            title="Role Promotion"
                            onClick={() => setActiveTab("promote")}
                        >
                            <FileTextIcon size={17} />
                        </button>
                        <button
                            type="button"
                            className="rail-btn"
                            title="System Stats"
                            onClick={() => setActiveTab("incidents")}
                        >
                            <ChartIcon size={17} />
                        </button>
                    </div>

                    <div className="rail-group">
                        <button
                            type="button"
                            className="rail-btn"
                            title="Refresh"
                            onClick={loadIncidents}
                        >
                            <RefreshIcon size={16} />
                        </button>
                    </div>
                </aside>

                {/* Left Column: Incidents List or Role Promotion Form */}
                <section className="alert-list-panel">
                    <div className="panel-title-bar">
                        <h2>
                            {activeTab === "promote"
                                ? "Promote User Role"
                                : "Platform Incidents"}
                        </h2>
                        <button
                            type="button"
                            className="panel-action-btn"
                            onClick={() =>
                                setActiveTab((prev) =>
                                    prev === "promote" ? "incidents" : "promote"
                                )
                            }
                        >
                            {activeTab === "promote" ? "Incidents" : "+ Promote"}
                        </button>
                    </div>

                    {activeTab === "promote" ? (
                        <div className="report-scroll">
                            <form className="d-form" onSubmit={handlePromote}>
                                <p style={{ fontSize: 12, color: "#64748b" }}>
                                    Promote a registered citizen User ID to Dispatcher or Response Team.
                                </p>

                                <div className="d-field">
                                    <label htmlFor="promote-uid">User ID</label>
                                    <input
                                        id="promote-uid"
                                        type="text"
                                        placeholder="MongoDB ObjectId"
                                        value={userIdInput}
                                        onChange={(e) => setUserIdInput(e.target.value)}
                                        required
                                    />
                                </div>

                                <div className="d-field">
                                    <label htmlFor="promote-role">Target Role</label>
                                    <select
                                        id="promote-role"
                                        value={targetRole}
                                        onChange={(e) =>
                                            setTargetRole(
                                                e.target.value as
                                                    | "DISPATCHER"
                                                    | "RESPONSE_TEAM"
                                            )
                                        }
                                    >
                                        <option value="DISPATCHER">Dispatcher</option>
                                        <option value="RESPONSE_TEAM">
                                            Response Team
                                        </option>
                                    </select>
                                </div>

                                {error && <div className="alert alert-error">{error}</div>}
                                {actionMessage && (
                                    <div className="alert alert-success">
                                        {actionMessage}
                                    </div>
                                )}

                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    disabled={promoting}
                                >
                                    {promoting ? "Promoting..." : "Promote User"}
                                </button>
                            </form>
                        </div>
                    ) : (
                        <div className="alert-list-scroll">
                            {loading ? (
                                <div style={{ padding: 16, color: "#64748b", fontSize: 13 }}>
                                    Loading incidents...
                                </div>
                            ) : incidents.length === 0 ? (
                                <div style={{ padding: 16, color: "#64748b", fontSize: 13 }}>
                                    No incidents recorded yet.
                                </div>
                            ) : (
                                incidents.map((incident, idx) => {
                                    const date = incident.createdAt
                                        ? new Date(incident.createdAt)
                                        : null;
                                    const timeStr =
                                        date && !Number.isNaN(date.getTime())
                                            ? date.toLocaleTimeString([], {
                                                  hour: "2-digit",
                                                  minute: "2-digit"
                                              })
                                            : "Just now";
                                    const isSelected =
                                        selectedIncident?._id === incident._id;

                                    return (
                                        <button
                                            key={incident._id}
                                            type="button"
                                            className={`alert-row ${
                                                isSelected ? "selected" : ""
                                            }`}
                                            onClick={() => setSelectedId(incident._id)}
                                        >
                                            <div className="alert-row-title">
                                                ALERT #{idx + 1} &mdash; {incident.title}
                                            </div>
                                            <div
                                                className={`alert-row-sub ${incident.status.toLowerCase()}`}
                                            >
                                                <span className="alert-row-time">
                                                    {timeStr}
                                                </span>
                                                <span>&mdash;</span>
                                                <span>
                                                    {incident.status.replaceAll("_", " ")}
                                                </span>
                                            </div>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    )}
                </section>

                {/* Center Map Stage */}
                <section className="center-map-wrap">
                    <div className="center-map-pill">
                        <MapPinIcon size={13} />
                        Platform-wide live incident overview
                    </div>

                    <IncidentMap
                        incidents={incidents}
                        selectedIncidentId={selectedIncident?._id || null}
                        onSelectIncident={(id) => setSelectedId(id)}
                    />
                </section>

                {/* Right Panel: Response Timeline & Admin Oversight */}
                <aside className="timeline-panel">
                    <div className="panel-title-bar">
                        <h2>Response Timeline</h2>
                    </div>

                    <div className="timeline-body">
                        {selectedIncident ? (
                            <div className="timeline-list">
                                <div
                                    className={`timeline-step ${
                                        timelineStage >= 0 ? "done" : ""
                                    }`}
                                >
                                    <span className="timeline-dot" />
                                    <div className="timeline-step-title">
                                        Alert Received
                                    </div>
                                    <div className="timeline-step-sub">
                                        {selectedIncident.createdAt
                                            ? new Date(
                                                  selectedIncident.createdAt
                                              ).toLocaleString()
                                            : "Logged"}
                                    </div>
                                </div>

                                <div
                                    className={`timeline-step ${
                                        timelineStage > 1
                                            ? "done"
                                            : timelineStage === 1
                                              ? "current"
                                              : ""
                                    }`}
                                >
                                    <span className="timeline-dot" />
                                    <div className="timeline-step-title">
                                        Dispatcher Review
                                    </div>
                                    <div className="timeline-step-sub">
                                        {timelineStage >= 1
                                            ? "Verified by dispatch"
                                            : "Awaiting triage"}
                                    </div>
                                </div>

                                <div
                                    className={`timeline-step ${
                                        timelineStage > 2
                                            ? "done"
                                            : timelineStage === 2
                                              ? "current"
                                              : ""
                                    }`}
                                >
                                    <span className="timeline-dot" />
                                    <div className="timeline-step-title">
                                        Response Team Dispatched
                                    </div>
                                    <div className="timeline-step-sub">
                                        {timelineStage >= 2
                                            ? "Unit en route / on scene"
                                            : "Pending assignment"}
                                    </div>
                                </div>

                                <div
                                    className={`timeline-step ${
                                        selectedIncident.status === "RESOLVED"
                                            ? "resolved"
                                            : ""
                                    }`}
                                >
                                    <span className="timeline-dot" />
                                    <div className="timeline-step-title">
                                        Incident Resolved
                                    </div>
                                    <div className="timeline-step-sub">
                                        {selectedIncident.status === "RESOLVED"
                                            ? "Closed"
                                            : "In progress"}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <p style={{ fontSize: 12.5, color: "#64748b" }}>
                                Select an incident to inspect its timeline.
                            </p>
                        )}
                    </div>

                    <div className="details-box">
                        <h3>Admin Oversight</h3>

                        {error && activeTab === "incidents" && (
                            <div className="alert alert-error">{error}</div>
                        )}
                        {actionMessage && activeTab === "incidents" && (
                            <div className="alert alert-success">{actionMessage}</div>
                        )}

                        {selectedIncident ? (
                            <div className="details-card">
                                <div
                                    style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        gap: 8
                                    }}
                                >
                                    <strong style={{ fontSize: 13 }}>
                                        {selectedIncident.title}
                                    </strong>
                                    <span
                                        className={`status-badge ${selectedIncident.status.toLowerCase()}`}
                                    >
                                        {selectedIncident.status.replaceAll("_", " ")}
                                    </span>
                                </div>

                                <p className="details-desc">
                                    {selectedIncident.description}
                                </p>

                                <div className="details-kv">
                                    <span>Category</span>
                                    <strong>
                                        {selectedIncident.category.replaceAll("_", " ")}
                                    </strong>
                                </div>

                                <button
                                    type="button"
                                    className="btn btn-danger-outline btn-sm"
                                    disabled={busyId === selectedIncident._id}
                                    onClick={() => handleDelete(selectedIncident._id)}
                                >
                                    {busyId === selectedIncident._id
                                        ? "Deleting..."
                                        : "Delete Incident"}
                                </button>
                            </div>
                        ) : (
                            <div className="details-card">
                                <p className="details-desc">No incident selected.</p>
                            </div>
                        )}
                    </div>
                </aside>
            </div>

            {/* Bottom Status Footer */}
            <footer className="dispatch-footer">
                <div className="footer-left">
                    <span className="footer-dot-orange" aria-hidden="true" />
                    <span>
                        {activeCount} active &bull; {incidents.length} total incidents
                    </span>
                </div>
                <div className="footer-right">
                    <span>System</span>
                    <span className="footer-dot-green" aria-hidden="true" />
                    <strong style={{ color: "#059669" }}>ONLINE</strong>
                </div>
            </footer>
        </div>
    );
}

export default AdminDashboard;
