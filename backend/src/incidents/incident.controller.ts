import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import mongoose from "mongoose";
import Incident from "./incident.model.js";
import User from "../users/user.model.js";


const allowedTransitions: Record<string, string[]> = {
    REPORTED: ["UNDER_REVIEW"],
    UNDER_REVIEW: ["VERIFIED", "REJECTED"],
    VERIFIED: ["ASSIGNED"],
   ASSIGNED: ["IN_PROGRESS"],
    IN_PROGRESS: ["RESOLVED"],
    REJECTED: [],
    RESOLVED: []
};
const calculateDistance = (
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
): number => {
    const earthRadius = 6371000;

    const toRadians = (degrees: number) =>
        degrees * (Math.PI / 180);

    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRadians(lat1)) *
        Math.cos(toRadians(lat2)) *
        Math.sin(dLon / 2) ** 2;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return earthRadius * c;
};

export const createIncident = async (req: AuthRequest, res: Response) => {
    try {
        const { title, description, category, location, evidenceImage } = req.body;

        const safeEvidence =
            typeof evidenceImage === "string" &&
            evidenceImage.startsWith("data:image/")
                ? evidenceImage
                : null;

        // Find recent incidents in the same category
        const recentIncidents = await Incident.find({
            category,
            status: {
                $in: ["REPORTED", "UNDER_REVIEW", "VERIFIED", "ASSIGNED", "IN_PROGRESS"]
            },
            createdAt: {
                $gte: new Date(Date.now() - 30 * 60 * 1000)
            }
        });

        // Check whether any incident is within 500 meters
        const possibleDuplicate = recentIncidents.find((incident) => {
            if (!incident.location) return false;

            const distance = calculateDistance(
                location.latitude,
                location.longitude,
                incident.location.latitude,
                incident.location.longitude
            );

            return distance <= 500;
        });

        // Create the new incident
        const incident = await Incident.create({
            title,
            description,
            category,
            location,
            reportedBy: req.user!.id,
            duplicateStatus: possibleDuplicate ? "PENDING_REVIEW" : "NONE",
            possibleDuplicateOf: possibleDuplicate?._id ?? null,
            evidenceImage: safeEvidence
        });

        res.status(201).json({
            success: true,
            message: possibleDuplicate
                ? "Incident reported. A possible duplicate was found and flagged for dispatcher review."
                : "Incident reported successfully.",
            data: incident
        });

    } catch (error) {
        if (error instanceof mongoose.Error.ValidationError) {
            res.status(400).json({
                success: false,
                message: error.message
            });
            return;
        }

        console.error("Create incident error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to create incident"
        });
    }
};
export const getIncidents = async (req: AuthRequest, res: Response) => {
    try {
        const filter =
            req.user?.role === "CITIZEN"
                ? { reportedBy: req.user.id }
                : {};

        const incidents = await Incident.find(filter)
            .populate("reportedBy", "name email")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: incidents.length,
            data: incidents
        });

    } catch (error) {
        console.error("Get incidents error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve incidents"
        });
    }
};


export const getIncidentById = async (req: Request, res: Response) => {
    try {
        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            res.status(404).json({
                success: false,
                message: "Incident not found"
            });
            return;
        }

        res.status(200).json({
            success: true,
            data: incident
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to retrieve incident"
        });
    }


};
export const updateIncident = async (req: AuthRequest, res: Response) => {
    try {
        const { title, description, category, location } = req.body;

        const isStaff = ["DISPATCHER", "ADMIN"].includes(req.user!.role);

        const filter = isStaff
            ? { _id: req.params.id }
            : { _id: req.params.id, reportedBy: req.user!.id };

        const incident = await Incident.findOneAndUpdate(
            filter,
            { title, description, category, location },
            {
                new: true,
                runValidators: true
            }
        );

        if (!incident) {
            res.status(404).json({
                success: false,
                message: "Incident not found or you are not authorized to update it"
            });
            return;
        }

        res.status(200).json({
            success: true,
            data: incident
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to update incident"
        });
    }
};

export const updateIncidentStatus = async (req: Request, res: Response) => {
    try {
        const { status } = req.body;

        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            res.status(404).json({
                success: false,
                message: "Incident not found"
            });
            return;
        }

        const currentStatus = incident.status;

        if (!allowedTransitions[currentStatus]?.includes(status)) {
            res.status(400).json({
                success: false,
                message: `Cannot change status from ${currentStatus} to ${status}`
            });
            return;
        }

        const updatedIncident = await Incident.findOneAndUpdate(
            {
                _id: req.params.id,
                status: currentStatus
            },
            {
                $set: { status }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!updatedIncident) {
            res.status(400).json({
                success: false,
                message: "Incident status could not be updated"
            });
            return;
        }

        res.status(200).json({
            success: true,
            data: updatedIncident
        });

    } catch (error) {
        console.error("Update status error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update incident status"
        });
    }
};

export const deleteIncident = async (req: AuthRequest, res: Response) => {
    try {
        const isStaff = ["DISPATCHER", "ADMIN"].includes(req.user!.role);

        const filter = isStaff
            ? { _id: req.params.id }
            : { _id: req.params.id, reportedBy: req.user!.id };

        const incident = await Incident.findOneAndDelete(filter);

        if (!incident) {
            res.status(404).json({
                success: false,
                message: "Incident not found or you are not authorized to delete it"
            });
            return;
        }

        res.status(200).json({
            success: true,
            message: "Incident deleted successfully"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to delete incident"
        });
    }
};

export const assignResponseTeam = async (req: Request, res: Response) => {
    try {
        const { responseTeamId } = req.body;

        const responseTeam = await User.findOne({
            _id: responseTeamId,
            role: "RESPONSE_TEAM"
        });

        if (!responseTeam) {
            res.status(404).json({
                success: false,
                message: "Response team member not found"
            });
            return;
        }

        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            res.status(404).json({
                success: false,
                message: "Incident not found"
            });
            return;
        }

        if (incident.duplicateStatus === "CONFIRMED") {
    res.status(400).json({
        success: false,
        message: "Confirmed duplicate incidents cannot be assigned"
    });
    return;
}
        if (incident.status !== "VERIFIED") {
            res.status(400).json({
                success: false,
                message: "Only verified incidents can be assigned"
            });
            return;
        }

       const updatedIncident = await Incident.findOneAndUpdate(
    {
        _id: req.params.id,
        status: "VERIFIED"
    },
    {
        $set: {
            assignedTo: responseTeam._id,
            status: "ASSIGNED"
        }
    },
    {
        new: true,
        runValidators: true
    }
);

if (!updatedIncident) {
    res.status(400).json({
        success: false,
        message: "Incident could not be assigned. Check its current status."
    });
    return;
}

        res.status(200).json({
            success: true,
            message: "Response team assigned successfully",
            data: updatedIncident
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to assign response team"
        });
    }
};


export const getMyAssignedIncidents = async (req: AuthRequest, res: Response) => {
    try {
        const incidents = await Incident.find({
            assignedTo: req.user!.id
        });

        res.status(200).json({
            success: true,
            count: incidents.length,
            data: incidents
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch assigned incidents"
        });
    }
};


export const updateAssignedIncidentStatus = async (
    req: AuthRequest,
    res: Response
) => {
    try {
        const { status } = req.body;

        const incident = await Incident.findOne({
            _id: req.params.id,
            assignedTo: req.user!.id
        });

        if (!incident) {
            res.status(404).json({
                success: false,
                message: "Incident not found or not assigned to you"
            });
            return;
        }

        const currentStatus = incident.status;

        if (!["IN_PROGRESS", "RESOLVED"].includes(status)) {
            res.status(400).json({
                success: false,
                message: "Response teams can only set IN_PROGRESS or RESOLVED"
            });
            return;
        }

        if (!allowedTransitions[currentStatus]?.includes(status)) {
            res.status(400).json({
                success: false,
                message: `Cannot change status from ${currentStatus} to ${status}`
            });
            return;
        }

      const updatedIncident = await Incident.findOneAndUpdate(
    {
        _id: req.params.id,
        assignedTo: req.user!.id,
        status: currentStatus
    },
    {
        $set: { status }
    },
    {
        returnDocument: "after",
        runValidators: true
    }
);

if (!updatedIncident) {
    res.status(400).json({
        success: false,
        message: "Incident status could not be updated"
    });
    return;
}

        res.status(200).json({
            success: true,
            message: "Incident status updated successfully",
            data: updatedIncident
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to update incident status"
        });
    }
};

export const getPossibleDuplicates = async (
    req: Request,
    res: Response
) => {
    try {
        const incidents = await Incident.find({
            duplicateStatus: "PENDING_REVIEW"
        })
        .populate("reportedBy", "name email")
        .populate("possibleDuplicateOf");

        res.status(200).json({
            success: true,
            count: incidents.length,
            data: incidents
        });

    } catch (error) {
        console.error("Fetch duplicates error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch possible duplicates"
        });
    }
};
export const confirmDuplicate = async (
    req: Request,
    res: Response
) => {
    try {
        const { originalIncidentId } = req.body;

        const duplicate = await Incident.findOne({
            _id: req.params.id,
            duplicateStatus: "PENDING_REVIEW"
        });

        if (!duplicate) {
            res.status(404).json({
                success: false,
                message: "Pending duplicate incident not found"
            });
            return;
        }

        if (
            duplicate.possibleDuplicateOf?.toString() !== originalIncidentId
        ) {
            res.status(400).json({
                success: false,
                message: "Original incident does not match the detected duplicate"
            });
            return;
        }

        const originalIncident = await Incident.findById(originalIncidentId);

        if (!originalIncident) {
            res.status(404).json({
                success: false,
                message: "Original incident not found"
            });
            return;
        }

        const updatedDuplicate = await Incident.findOneAndUpdate(
            {
                _id: req.params.id,
                duplicateStatus: "PENDING_REVIEW"
            },
            {
                $set: {
                    duplicateStatus: "CONFIRMED",
                    duplicateOf: originalIncidentId
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        res.status(200).json({
            success: true,
            message: "Duplicate confirmed successfully",
            data: updatedDuplicate
        });

    } catch (error) {
        console.error("Confirm duplicate error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to confirm duplicate"
        });
    }
};
export const markNotDuplicate = async (
    req: Request,
    res: Response
) => {
    try {
        const incident = await Incident.findOneAndUpdate(
            {
                _id: req.params.id,
                duplicateStatus: "PENDING_REVIEW"
            },
            {
                $set: {
                    duplicateStatus: "NOT_DUPLICATE",
                    possibleDuplicateOf: null
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!incident) {
            res.status(404).json({
                success: false,
                message: "Pending duplicate incident not found"
            });
            return;
        }

        res.status(200).json({
            success: true,
            message: "Incident marked as not a duplicate",
            data: incident
        });

    } catch (error) {
        console.error("Mark not duplicate error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to mark incident as not a duplicate"
        });
    }
};