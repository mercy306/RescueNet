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
    createIncident,
    deleteIncident,
    getIncidents,
    type Incident,
    type IncidentCategory,
    type IncidentStatus
} from "../../services/incident.service";
import { getErrorMessage } from "../../utils/error";
import { compressImageToDataUrl } from "../../utils/image";
import "../../styles/dashboard.css";
import "./CitizenDashboard.css";

type ActiveTab = "dashboard" | "report" | "incidents";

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

function CitizenDashboard() {
    const { user, logout } = useAuth();

    const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard");
    const [incidents, setIncidents] = useState<Incident[]>([]);
    const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
    const [loadingList, setLoadingList] = useState(true);
    const [listError, setListError] = useState("");

    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [category, setCategory] = useState<IncidentCategory>("FIRE");
    const [useManualLocation, setUseManualLocation] = useState(false);
    const [latitude, setLatitude] = useState("");
    const [longitude, setLongitude] = useState("");
    const [evidenceImage, setEvidenceImage] = useState<string | null>(null);
    const [submitState, setSubmitState] = useState<
        "idle" | "locating" | "submitting"
    >("idle");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const refreshIncidents = useCallback(async () => {
        setListError("");
        try {
            const response = await getIncidents();
            const list = response.data || [];
            setIncidents(list);
            setSelectedIncidentId((prev) => prev || list[0]?._id || null);
        } catch (err: unknown) {
            setListError(getErrorMessage(err, "Failed to load incidents."));
        } finally {
            setLoadingList(false);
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
                        setSelectedIncidentId(list[0]._id);
                    }
                }
            } catch (err: unknown) {
                if (!ignore) {
                    setListError(getErrorMessage(err, "Failed to load incidents."));
                }
            } finally {
                if (!ignore) {
                    setLoadingList(false);
                }
            }
        }

        fetchInitial();
        return () => {
            ignore = true;
        };
    }, []);

    const handleMapPick = useCallback((lat: number, lng: number) => {
        setUseManualLocation(true);
        setLatitude(lat.toFixed(5));
        setLongitude(lng.toFixed(5));
        setActiveTab("report");
    }, []);

    const pickedLocation = useMemo(() => {
        if (!useManualLocation) return null;
        const lat = Number(latitude);
        const lng = Number(longitude);
        if (!latitude || !longitude || Number.isNaN(lat) || Number.isNaN(lng)) {
            return null;
        }
        return { latitude: lat, longitude: lng };
    }, [useManualLocation, latitude, longitude]);

    const submitWithCoordinates = async (lat: number, lng: number) => {
        setSubmitState("submitting");
        try {
            const response = await createIncident({
                title: title.trim(),
                description: description.trim(),
                category,
                location: { latitude: lat, longitude: lng },
                evidenceImage: evidenceImage || undefined
            });

            setMessage(response.message || "Alert sent successfully!");
            setTitle("");
            setDescription("");
            setEvidenceImage(null);
            await refreshIncidents();
            if (response.data?._id) {
                setSelectedIncidentId(response.data._id);
            }
            setActiveTab("dashboard");
        } catch (err: unknown) {
            setError(getErrorMessage(err, "Failed to report incident."));
        } finally {
            setSubmitState("idle");
        }
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setMessage("");
        setError("");

        if (useManualLocation) {
            const lat = Number(latitude);
            const lng = Number(longitude);
            if (
                Number.isNaN(lat) ||
                Number.isNaN(lng) ||
                lat < -90 ||
                lat > 90 ||
                lng < -180 ||
                lng > 180
            ) {
                setError("Enter valid coordinates or click a point on the map.");
                return;
            }
            await submitWithCoordinates(lat, lng);
            return;
        }

        if (!navigator.geolocation) {
            setError("GPS unavailable. Click the map or enter coordinates.");
            setUseManualLocation(true);
            return;
        }

        setSubmitState("locating");

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                await submitWithCoordinates(
                    position.coords.latitude,
                    position.coords.longitude
                );
            },
            () => {
                setError("GPS denied. Click anywhere on the map to pin location.");
                setUseManualLocation(true);
                setSubmitState("idle");
            },
            { enableHighAccuracy: true, timeout: 15000 }
        );
    };

    const handleDelete = async (id: string) => {
        setDeletingId(id);
        setListError("");
        try {
            await deleteIncident(id);
            setIncidents((prev) => {
                const next = prev.filter((item) => item._id !== id);
                if (selectedIncidentId === id) {
                    setSelectedIncidentId(next[0]?._id || null);
                }
                return next;
            });
        } catch (err: unknown) {
            setListError(getErrorMessage(err, "Failed to withdraw incident."));
        } finally {
            setDeletingId(null);
        }
    };

    const selectedIncident = useMemo(() => {
        return (
            incidents.find((i) => i._id === selectedIncidentId) ||
            incidents[0] ||
            null
        );
    }, [incidents, selectedIncidentId]);

    const activeCount = useMemo(
        () =>
            incidents.filter((i) => !["RESOLVED", "REJECTED"].includes(i.status))
                .length,
        [incidents]
    );

    const userInitial = (user?.name?.trim()?.[0] || "U").toUpperCase();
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
                    <span className="dispatch-brand-title">RescueNet Dispatch</span>
                </div>

                <div className="dispatch-top-actions">
                    <button
                        type="button"
                        className="bell-btn"
                        onClick={refreshIncidents}
                        title="Refresh Alerts"
                        aria-label="Refresh Alerts"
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
                <nav className="subnav-tabs" aria-label="Workspace tabs">
                    <button
                        type="button"
                        className={`subnav-tab ${
                            activeTab === "dashboard" ? "active" : ""
                        }`}
                        onClick={() => setActiveTab("dashboard")}
                    >
                        Dashboard
                    </button>
                    <button
                        type="button"
                        className={`subnav-tab ${
                            activeTab === "report" ? "active" : ""
                        }`}
                        onClick={() => setActiveTab("report")}
                    >
                        Report Emergency
                    </button>
                    <button
                        type="button"
                        className={`subnav-tab ${
                            activeTab === "incidents" ? "active" : ""
                        }`}
                        onClick={() => setActiveTab("incidents")}
                    >
                        Incidents ({incidents.length})
                    </button>
                </nav>

                <div className="system-status-pill">
                    <span className="system-dot" aria-hidden="true" />
                    <span>System Status</span>
                </div>
            </div>

            {/* 4-Zone Body: Icon Rail + Left Alert List / Report + Center Map + Right Timeline */}
            <div className="dispatch-body">
                <aside className="icon-rail" aria-label="Quick tools">
                    <div className="rail-group">
                        <button
                            type="button"
                            className={`rail-btn ${
                                activeTab === "dashboard" ? "active" : ""
                            }`}
                            title="Dashboard"
                            onClick={() => setActiveTab("dashboard")}
                        >
                            <GridIcon size={17} />
                        </button>
                        <button
                            type="button"
                            className={`rail-btn ${
                                activeTab === "report" ? "active" : ""
                            }`}
                            title="Report Emergency"
                            onClick={() => setActiveTab("report")}
                        >
                            <MapPinIcon size={17} />
                        </button>
                        <button
                            type="button"
                            className={`rail-btn ${
                                activeTab === "incidents" ? "active" : ""
                            }`}
                            title="All Incidents"
                            onClick={() => setActiveTab("incidents")}
                        >
                            <FileTextIcon size={17} />
                        </button>
                        <button
                            type="button"
                            className="rail-btn"
                            title="Refresh"
                            onClick={refreshIncidents}
                        >
                            <ChartIcon size={17} />
                        </button>
                    </div>

                    <div className="rail-group">
                        <button
                            type="button"
                            className="rail-btn"
                            title="Refresh Feed"
                            onClick={refreshIncidents}
                        >
                            <RefreshIcon size={16} />
                        </button>
                    </div>
                </aside>

                {/* Left Column: Alert List or Report Form */}
                <section className="alert-list-panel">
                    <div className="panel-title-bar">
                        <h2>
                            {activeTab === "report"
                                ? "Report Emergency"
                                : "Incident Alert List"}
                        </h2>
                        <button
                            type="button"
                            className="panel-action-btn"
                            onClick={() =>
                                setActiveTab((prev) =>
                                    prev === "report" ? "dashboard" : "report"
                                )
                            }
                        >
                            {activeTab === "report" ? "View List" : "+ Report"}
                        </button>
                    </div>

                    {activeTab === "report" ? (
                        <div className="report-scroll">
                            <form className="d-form" onSubmit={handleSubmit}>
                                <div className="d-field">
                                    <label htmlFor="r-title">Incident Title</label>
                                    <input
                                        id="r-title"
                                        type="text"
                                        placeholder="e.g., Fire near Central Park"
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                        required
                                        minLength={3}
                                    />
                                </div>

                                <div className="d-field">
                                    <label htmlFor="r-cat">Emergency Category</label>
                                    <select
                                        id="r-cat"
                                        value={category}
                                        onChange={(e) =>
                                            setCategory(e.target.value as IncidentCategory)
                                        }
                                    >
                                        <option value="FIRE">Fire</option>
                                        <option value="MEDICAL">Medical</option>
                                        <option value="ROAD_ACCIDENT">Road Accident</option>
                                        <option value="CRIME">Crime</option>
                                        <option value="NATURAL_DISASTER">
                                            Natural Disaster
                                        </option>
                                        <option value="OTHER">Other</option>
                                    </select>
                                </div>

                                <div className="d-field">
                                    <label htmlFor="r-desc">Description</label>
                                    <textarea
                                        id="r-desc"
                                        rows={3}
                                        placeholder="Describe what happened..."
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        required
                                        minLength={10}
                                    />
                                </div>

                                <div
                                    style={{
                                        background: "#f8fafc",
                                        border: "1px solid #e2e8f0",
                                        borderRadius: 8,
                                        padding: 10
                                    }}
                                >
                                    <div
                                        style={{
                                            display: "flex",
                                            justifyContent: "space-between",
                                            fontSize: 12,
                                            fontWeight: 600,
                                            marginBottom: 6
                                        }}
                                    >
                                        <span>GPS Location</span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setUseManualLocation((p) => !p)
                                            }
                                            style={{
                                                border: "none",
                                                background: "none",
                                                color: "#ea580c",
                                                fontWeight: 600,
                                                cursor: "pointer"
                                            }}
                                        >
                                            {useManualLocation ? "Auto GPS" : "Manual / Map"}
                                        </button>
                                    </div>
                                    {useManualLocation ? (
                                        <div
                                            style={{
                                                display: "grid",
                                                gridTemplateColumns: "1fr 1fr",
                                                gap: 6
                                            }}
                                        >
                                            <input
                                                type="number"
                                                step="any"
                                                placeholder="Lat"
                                                value={latitude}
                                                onChange={(e) => setLatitude(e.target.value)}
                                                required
                                                style={{
                                                    padding: "6px 8px",
                                                    border: "1px solid #cbd5e1",
                                                    borderRadius: 6,
                                                    fontSize: 12
                                                }}
                                            />
                                            <input
                                                type="number"
                                                step="any"
                                                placeholder="Lng"
                                                value={longitude}
                                                onChange={(e) =>
                                                    setLongitude(e.target.value)
                                                }
                                                required
                                                style={{
                                                    padding: "6px 8px",
                                                    border: "1px solid #cbd5e1",
                                                    borderRadius: 6,
                                                    fontSize: 12
                                                }}
                                            />
                                        </div>
                                    ) : (
                                        <p style={{ fontSize: 11.5, color: "#64748b" }}>
                                            Auto GPS on submit, or click the map to pin.
                                        </p>
                                    )}
                                </div>

                                <div className="d-field">
                                    <label htmlFor="r-photo">
                                        Photo Evidence (Optional)
                                    </label>
                                    <input
                                        id="r-photo"
                                        type="file"
                                        accept="image/*"
                                        onChange={async (e) => {
                                            const file = e.target.files?.[0];
                                            if (!file) return;
                                            try {
                                                const dataUrl =
                                                    await compressImageToDataUrl(file);
                                                setEvidenceImage(dataUrl);
                                            } catch (err: unknown) {
                                                setError(
                                                    getErrorMessage(
                                                        err,
                                                        "Could not load image."
                                                    )
                                                );
                                            }
                                        }}
                                    />
                                    {evidenceImage && (
                                        <div
                                            style={{
                                                position: "relative",
                                                marginTop: 6
                                            }}
                                        >
                                            <img
                                                src={evidenceImage}
                                                alt="Emergency evidence preview"
                                                style={{
                                                    width: "100%",
                                                    maxHeight: 130,
                                                    objectFit: "cover",
                                                    borderRadius: 8,
                                                    border: "1px solid #e2e8f0"
                                                }}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setEvidenceImage(null)}
                                                style={{
                                                    position: "absolute",
                                                    top: 6,
                                                    right: 6,
                                                    padding: "2px 8px",
                                                    borderRadius: 6,
                                                    border: "none",
                                                    background: "rgba(15,23,42,0.75)",
                                                    color: "#fff",
                                                    fontSize: 11,
                                                    cursor: "pointer"
                                                }}
                                            >
                                                Remove
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {error && <div className="alert alert-error">{error}</div>}
                                {message && (
                                    <div className="alert alert-success">{message}</div>
                                )}

                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    disabled={submitState !== "idle"}
                                >
                                    {submitState === "locating"
                                        ? "Detecting GPS..."
                                        : submitState === "submitting"
                                          ? "Sending Alert..."
                                          : "Send Emergency Alert"}
                                </button>
                            </form>
                        </div>
                    ) : (
                        <div className="alert-list-scroll">
                            {listError && (
                                <div
                                    className="alert alert-error"
                                    style={{ margin: 10 }}
                                >
                                    {listError}
                                </div>
                            )}

                            {loadingList ? (
                                <div style={{ padding: 16, color: "#64748b", fontSize: 13 }}>
                                    Loading alerts...
                                </div>
                            ) : incidents.length === 0 ? (
                                <div style={{ padding: 16, color: "#64748b", fontSize: 13 }}>
                                    No incidents reported yet.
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
                                            onClick={() =>
                                                setSelectedIncidentId(incident._id)
                                            }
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
                        {activeTab === "report"
                            ? "Click anywhere on the map to set emergency location"
                            : "Select an alert or map pin to inspect timeline"}
                    </div>

                    <IncidentMap
                        incidents={incidents}
                        selectedIncidentId={selectedIncident?._id || null}
                        pickedLocation={pickedLocation}
                        interactivePick={activeTab === "report"}
                        onPickLocation={handleMapPick}
                        onSelectIncident={(id) => setSelectedIncidentId(id)}
                    />
                </section>

                {/* Right Panel: Response Timeline & Selected Incident Details */}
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
                                Select an incident to view its live response timeline.
                            </p>
                        )}
                    </div>

                    <div className="details-box">
                        <h3>Incident Details</h3>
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
                                        <span>Coordinates</span>
                                        <strong>
                                            {selectedIncident.location.latitude.toFixed(4)}
                                            ,{" "}
                                            {selectedIncident.location.longitude.toFixed(4)}
                                        </strong>
                                    </div>
                                )}

                                {selectedIncident.status === "REPORTED" && (
                                    <button
                                        type="button"
                                        className="btn btn-danger-outline btn-sm"
                                        disabled={deletingId === selectedIncident._id}
                                        onClick={() => handleDelete(selectedIncident._id)}
                                    >
                                        {deletingId === selectedIncident._id
                                            ? "Withdrawing..."
                                            : "Withdraw Alert"}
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
                        {activeCount} active emergency{" "}
                        {activeCount === 1 ? "alert" : "alerts"}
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

export default CitizenDashboard;
