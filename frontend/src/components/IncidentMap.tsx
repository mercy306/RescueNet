import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { ResponseTeamMember } from "../services/auth.service";
import type { Incident } from "../services/incident.service";

interface IncidentMapProps {
    incidents: Incident[];
    teams?: ResponseTeamMember[];
    selectedIncidentId?: string | null;
    pickedLocation?: { latitude: number; longitude: number } | null;
    interactivePick?: boolean;
    onPickLocation?: (lat: number, lng: number) => void;
    onSelectIncident?: (id: string) => void;
}

const STATUS_COLORS: Record<string, string> = {
    REPORTED: "#ea580c",
    UNDER_REVIEW: "#f59e0b",
    VERIFIED: "#0ea5e9",
    ASSIGNED: "#2563eb",
    IN_PROGRESS: "#0ea5e9",
    RESOLVED: "#10b981",
    REJECTED: "#ef4444"
};

function createPinIcon(color: string, isSelected = false) {
    const size = isSelected ? 34 : 26;
    const pulseClass = isSelected ? "custom-map-pin-pulse" : "";
    const outerRing = isSelected
        ? `0 0 0 8px ${color}33, 0 0 0 16px ${color}18, 0 4px 12px rgba(0,0,0,0.28)`
        : `0 0 0 5px ${color}28, 0 2px 8px rgba(0,0,0,0.25)`;
    return L.divIcon({
        className: "custom-map-pin",
        html: `<div class="${pulseClass}" style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2.5px solid #fff;box-shadow:${outerRing};display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:${isSelected ? 15 : 12}px;line-height:1;">!</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2]
    });
}

function createTeamIcon(available: boolean, initials: string) {
    const bg = available ? "#0f766e" : "#2563eb";
    return L.divIcon({
        className: "custom-team-pin",
        html: `<div style="width:28px;height:28px;border-radius:8px;background:${bg};border:2px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:11px;letter-spacing:-0.02em;">${initials}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
    });
}

function IncidentMap({
    incidents,
    teams = [],
    selectedIncidentId,
    pickedLocation,
    interactivePick = false,
    onPickLocation,
    onSelectIncident
}: IncidentMapProps) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<L.Map | null>(null);
    const markersLayerRef = useRef<L.LayerGroup | null>(null);
    const teamsLayerRef = useRef<L.LayerGroup | null>(null);
    const pickedLayerRef = useRef<L.LayerGroup | null>(null);
    const onPickRef = useRef(onPickLocation);
    const onSelectRef = useRef(onSelectIncident);

    useEffect(() => {
        onPickRef.current = onPickLocation;
        onSelectRef.current = onSelectIncident;
    }, [onPickLocation, onSelectIncident]);

    useEffect(() => {
        if (!containerRef.current || mapRef.current) return;

        const firstIncident = incidents.find((i) => i.location);
        const initialCenter: [number, number] = firstIncident
            ? [firstIncident.location.latitude, firstIncident.location.longitude]
            : [9.03, 38.74];

        const map = L.map(containerRef.current, {
            center: initialCenter,
            zoom: 13,
            zoomControl: false,
            zoomAnimation: true,
            fadeAnimation: true,
            markerZoomAnimation: true
        });

        L.control.zoom({ position: "bottomright" }).addTo(map);

        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap contributors",
            maxZoom: 19
        }).addTo(map);

        markersLayerRef.current = L.layerGroup().addTo(map);
        teamsLayerRef.current = L.layerGroup().addTo(map);
        pickedLayerRef.current = L.layerGroup().addTo(map);

        map.on("click", (e: L.LeafletMouseEvent) => {
            if (onPickRef.current) {
                onPickRef.current(e.latlng.lat, e.latlng.lng);
            }
        });

        mapRef.current = map;

        return () => {
            map.remove();
            mapRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const layer = markersLayerRef.current;
        const map = mapRef.current;
        if (!layer || !map) return;

        layer.clearLayers();

        incidents.forEach((incident) => {
            if (!incident.location) return;
            const { latitude, longitude } = incident.location;
            const isSelected = incident._id === selectedIncidentId;
            const color = STATUS_COLORS[incident.status] || "#ea580c";

            const marker = L.marker([latitude, longitude], {
                icon: createPinIcon(color, isSelected)
            });

            marker.bindPopup(
                `<div style="min-width:170px;font-family:inherit;">
                    <div style="font-weight:700;font-size:13px;margin-bottom:3px;color:#0f172a;">${incident.title}</div>
                    <div style="font-size:11px;font-weight:700;color:${color};margin-bottom:4px;">${incident.status.replaceAll("_", " ")} &bull; ${incident.category.replaceAll("_", " ")}</div>
                    <div style="font-size:12px;color:#475569;">${incident.description || ""}</div>
                </div>`
            );

            marker.on("click", () => {
                onSelectRef.current?.(incident._id);
            });

            marker.addTo(layer);

            if (isSelected) {
                map.flyTo([latitude, longitude], 15, {
                    duration: 0.85,
                    easeLinearity: 0.25
                });
                marker.openPopup();
            }
        });
    }, [incidents, selectedIncidentId]);

    useEffect(() => {
        const layer = teamsLayerRef.current;
        if (!layer) return;

        layer.clearLayers();
        if (teams.length === 0) return;

        const baseLat = incidents[0]?.location?.latitude ?? 9.03;
        const baseLng = incidents[0]?.location?.longitude ?? 38.74;

        teams.forEach((team, idx) => {
            const assignedIncident = incidents.find(
                (i) =>
                    i.assignedTo === team._id &&
                    ["ASSIGNED", "IN_PROGRESS"].includes(i.status)
            );

            const lat = assignedIncident?.location
                ? assignedIncident.location.latitude + 0.0018
                : baseLat + ((idx % 3) - 1) * 0.008 + 0.004;
            const lng = assignedIncident?.location
                ? assignedIncident.location.longitude + 0.0018
                : baseLng + ((idx % 2 === 0 ? 1 : -1) * 0.009);

            const initials = team.name
                .split(" ")
                .map((w) => w[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();

            const marker = L.marker([lat, lng], {
                icon: createTeamIcon(team.available, initials || "RT")
            });

            marker.bindPopup(
                `<div style="min-width:150px;font-family:inherit;">
                    <div style="font-weight:700;font-size:13px;color:#0f172a;">${team.name}</div>
                    <div style="font-size:11px;font-weight:700;color:${team.available ? "#0f766e" : "#2563eb"};margin-top:2px;">
                        ${team.available ? "Unit Available" : `On Assignment (${team.activeAssignments} active)`}
                    </div>
                </div>`
            );

            marker.addTo(layer);
        });
    }, [teams, incidents]);

    useEffect(() => {
        const layer = pickedLayerRef.current;
        const map = mapRef.current;
        if (!layer || !map) return;

        layer.clearLayers();

        if (pickedLocation) {
            const marker = L.marker(
                [pickedLocation.latitude, pickedLocation.longitude],
                { icon: createPinIcon("#ea580c", true) }
            );
            marker.bindPopup("Selected Emergency Location");
            marker.addTo(layer);

            if (interactivePick) {
                map.flyTo(
                    [pickedLocation.latitude, pickedLocation.longitude],
                    15,
                    { duration: 0.75, easeLinearity: 0.25 }
                );
            }
        }
    }, [pickedLocation, interactivePick]);

    return (
        <div
            ref={containerRef}
            style={{ width: "100%", height: "100%", minHeight: 340 }}
            aria-label="Live emergency incidents map"
        />
    );
}

export default IncidentMap;
