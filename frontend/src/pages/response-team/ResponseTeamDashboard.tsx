import { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIcon,
    FileTextIcon,
    GridIcon,
    MapPinIcon,
    RefreshIcon,
    ShieldAlertIcon
} from "../../components/Icons";
import IncidentMap from "../../components/IncidentMap";
import { useAuth } from "../../hooks/useAuth";
import {
    getMyAssignedIncidents,
    updateAssignedIncidentStatus,
    type Incident,
    type IncidentStatus
} from "../../services/incident.service";
import { getErrorMessage } from "../../utils/error";
import "../../styles/dashboard.css";
import "../citizen/CitizenDashboard.css";

type TeamTab = "all" | "ASSIGNED" | "IN_PROGRESS" | "RESOLVED";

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

function ResponseTeamDashboard() {
    const { user, logout } = useAuth();

    const [activeTab, setActiveTab] = useState<TeamTab>("all");
    const [incidents, setIncidents] = useState<Incident[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionMessage, setActionMessage] = useState("");
    const [busyId, setBusyId] = useState<string | null>(null);

    const loadAssigned = useCallback(async () => {
        setError("");
        try {
            const response = await getMyAssignedIncidents();
            const list = response.data || [];
            setIncidents(list);
            setSelectedId((prev) => prev || list[0]?._id || null);
        } catch (err: unknown) {
            setError(
                getErrorMessage(err, "Failed to load assigned incidents.")
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let ignore = false;

        async function fetchInitial() {
            try {
                const response = await getMyAssignedIncidents();
                if (!ignore) {
                    const list = response.data || [];
                    setIncidents(list);
                    if (list[0]?._id) {
                        setSelectedId(list[0]._id);
                    }
                }
            } catch (err: unknown) {
                if (!ignore) {
                    setError(
                        getErrorMessage(err, "Failed to load assigned incidents.")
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

    const handleTeamStatus = async (
        id: string,
        status: "IN_PROGRESS" | "RESOLVED"
    ) => {
        setBusyId(id);
        setError("");
        setActionMessage("");
        try {
            await updateAssignedIncidentStatus(id, status);
            setActionMessage(
                status === "IN_PROGRESS"
                    ? "Response started — marked In Progress."
                    : "Incident marked as Resolved."
            );
            await loadAssigned();
        } catch (err: unknown) {
            setError(getErrorMessage(err, "Failed to update incident status."));
        } finally {
            setBusyId(null);
        }
    };

    const counts = useMemo(
        () => ({
            all: incidents.length,
            assigned: incidents.filter((i) => i.status === "ASSIGNED").length,
            inProgress: incidents.filter((i) => i.status === "IN_PROGRESS").length,
            resolved: incidents.filter((i) => i.status === "RESOLVED").length
        }),
        [incidents]
    );

    const visibleIncidents = useMemo(() => {
        if (activeTab === "all") return incidents;
        return incidents.filter((i) => i.status === activeTab);
    }, [incidents, activeTab]);

    const selectedIncident = useMemo(() => {
        return (
            visibleIncidents.find((i) => i._id === selectedId) ||
            visibleIncidents[0] ||
            null
        );
    }, [visibleIncidents, selectedId]);

    const userInitial = (user?.name?.trim()?.[0] || "T").toUpperCase();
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
                    <span className="dispatch-brand-title">
                        RescueNet Field Ops
                    </span>
                </div>

                <div className="dispatch-top-actions">
                    <button
                        type="button"
                        className="bell-btn"
                        onClick={loadAssigned}
                        title="Refresh Assignments"
                        aria-label="Refresh Assignments"
                    >
                        <ActivityIcon size={15} />
                        <span className="bell-count">
                            {counts.assigned + counts.inProgress}
                        </span>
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
                <nav className="subnav-tabs" aria-label="Field unit tabs">
                    <button
                        type="button"
                        className={`subnav-tab ${activeTab === "all" ? "active" : ""}`}
                        onClick={() => setActiveTab("all")}
                    >
                        All Assigned ({counts.all})
                    </button>
                    <button
                        type="button"
                        className={`subnav-tab ${
                            activeTab === "ASSIGNED" ? "active" : ""
                        }`}
                        onClick={() => setActiveTab("ASSIGNED")}
                    >
                        Awaiting Start ({counts.assigned})
                    </button>
                    <button
                        type="button"
                        className={`subnav-tab ${
                            activeTab === "IN_PROGRESS" ? "active" : ""
                        }`}
                        onClick={() => setActiveTab("IN_PROGRESS")}
                    >
                        In Progress ({counts.inProgress})
                    </button>
                    <button
                        type="button"
                        className={`subnav-tab ${
                            activeTab === "RESOLVED" ? "active" : ""
                        }`}
                        onClick={() => setActiveTab("RESOLVED")}
                    >
                        Resolved ({counts.resolved})
                    </button>
                </nav>
            </div>

            {/* 4-Zone Body */}
            <div className="dispatch-body">
                <aside className="icon-rail" aria-label="Field tools">
                    <div className="rail-group">
                        <button
                            type="button"
                            className={`rail-btn ${activeTab === "all" ? "active" : ""}`}
                            title="All Assigned"
                            onClick={() => setActiveTab("all")}
                        >
                            <GridIcon size={17} />
                        </button>
                        <button
                            type="button"
                            className={`rail-btn ${
                                activeTab === "ASSIGNED" ? "active" : ""
                            }`}
                            title="Awaiting Start"
                            onClick={() => setActiveTab("ASSIGNED")}
                        >
                            <FileTextIcon size={17} />
                        </button>
                        <button
                            type="button"
                            className={`rail-btn ${
                                activeTab === "IN_PROGRESS" ? "active" : ""
                            }`}
                            title="In Progress"
                            onClick={() => setActiveTab("IN_PROGRESS")}
                        >
                            <MapPinIcon size={17} />
                        </button>
                    </div>

                    <div className="rail-group">
                        <button
                            type="button"
                            className="rail-btn"
                            title="Refresh Assignments"
                            onClick={loadAssigned}
                        >
                            <RefreshIcon size={16} />
                        </button>
                    </div>
                </aside>

                {/* Left Column: Assigned Incident List */}
                <section className="alert-list-panel">
                    <div className="panel-title-bar">
                        <h2>Assigned Incidents</h2>
                        <button
                            type="button"
                            className="panel-action-btn"
                            onClick={loadAssigned}
                            disabled={loading}
                        >
                            Refresh
                        </button>
                    </div>

                    <div className="alert-list-scroll">
                        {loading ? (
                            <div style={{ padding: 16, color: "#64748b", fontSize: 13 }}>
                                Loading assignments...
                            </div>
                        ) : visibleIncidents.length === 0 ? (
                            <div style={{ padding: 16, color: "#64748b", fontSize: 13 }}>
                                No incidents in this view.
                            </div>
                        ) : (
                            visibleIncidents.map((incident, idx) => {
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
                                            UNIT TASK #{idx + 1} &mdash; {incident.title}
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
                </section>

                {/* Center Map Stage */}
                <section className="center-map-wrap">
                    <div className="center-map-pill">
                        <MapPinIcon size={13} />
                        Select an assigned incident to view route &amp; update status
                    </div>

                    <IncidentMap
                        incidents={visibleIncidents}
                        selectedIncidentId={selectedIncident?._id || null}
                        onSelectIncident={(id) => setSelectedId(id)}
                    />
                </section>

                {/* Right Panel: Response Timeline & Field Actions */}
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
                                        timelineStage >= 1 ? "done" : ""
                                    }`}
                                >
                                    <span className="timeline-dot" />
                                    <div className="timeline-step-title">
                                        Verified &amp; Dispatched
                                    </div>
                                    <div className="timeline-step-sub">
                                        Assigned to your unit
                                    </div>
                                </div>

                                <div
                                    className={`timeline-step ${
                                        selectedIncident.status === "RESOLVED"
                                            ? "done"
                                            : selectedIncident.status === "IN_PROGRESS"
                                              ? "current"
                                              : ""
                                    }`}
                                >
                                    <span className="timeline-dot" />
                                    <div className="timeline-step-title">
                                        On-Scene Response
                                    </div>
                                    <div className="timeline-step-sub">
                                        {selectedIncident.status === "IN_PROGRESS"
                                            ? "In progress"
                                            : selectedIncident.status === "RESOLVED"
                                              ? "Completed"
                                              : "Ready to start"}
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
                                            : "Pending completion"}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <p style={{ fontSize: 12.5, color: "#64748b" }}>
                                Select an assignment to view its timeline.
                            </p>
                        )}
                    </div>

                    <div className="details-box">
                        <h3>Field Actions</h3>

                        {error && <div className="alert alert-error">{error}</div>}
                        {actionMessage && (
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

                                {selectedIncident.location && (
                                    <div className="details-kv">
                                        <span>GPS</span>
                                        <a
                                            href={`https://www.google.com/maps?q=${selectedIncident.location.latitude},${selectedIncident.location.longitude}`}
                                            target="_blank"
                                            rel="noreferrer"
                                            style={{
                                                color: "#ea580c",
                                                fontWeight: 600,
                                                textDecoration: "none"
                                            }}
                                        >
                                            Open Directions
                                        </a>
                                    </div>
                                )}

                                {selectedIncident.status === "ASSIGNED" && (
                                    <button
                                        type="button"
                                        className="btn btn-primary btn-sm"
                                        disabled={busyId === selectedIncident._id}
                                        onClick={() =>
                                            handleTeamStatus(
                                                selectedIncident._id,
                                                "IN_PROGRESS"
                                            )
                                        }
                                    >
                                        Start Response
                                    </button>
                                )}

                                {selectedIncident.status === "IN_PROGRESS" && (
                                    <button
                                        type="button"
                                        className="btn btn-primary btn-sm"
                                        disabled={busyId === selectedIncident._id}
                                        onClick={() =>
                                            handleTeamStatus(
                                                selectedIncident._id,
                                                "RESOLVED"
                                            )
                                        }
                                    >
                                        Mark Resolved
                                    </button>
                                )}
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
                        {counts.assigned + counts.inProgress} active field{" "}
                        {counts.assigned + counts.inProgress === 1
                            ? "assignment"
                            : "assignments"}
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

export default ResponseTeamDashboard;
