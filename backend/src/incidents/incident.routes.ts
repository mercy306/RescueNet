import { Router } from "express";
import { protect } from "../middleware/auth.middleware.js";
import { authorize } from "../middleware/role.middleware.js";           
import {
    createIncident,
    getIncidents,
 getIncidentById, 
 updateIncident,  
 deleteIncident,
  updateIncidentStatus,
  assignResponseTeam,
  getMyAssignedIncidents,
  updateAssignedIncidentStatus,
  markNotDuplicate

} from "./incident.controller.js";
import {
    // your existing imports
    getPossibleDuplicates
} from "./incident.controller.js";

import {
    // Keep your existing imports
    confirmDuplicate
} from "./incident.controller.js";

const router = Router();

router.post("/", protect, createIncident);
router.get("/", protect, getIncidents);
router.get(
    "/my-assigned",
    protect,
    authorize("RESPONSE_TEAM"),
    getMyAssignedIncidents
);
router.patch(
    "/:id/team-status",
    protect,
    authorize("RESPONSE_TEAM"),
    updateAssignedIncidentStatus
);
router.patch(
    "/:id/confirm-duplicate",
    protect,
    authorize("DISPATCHER", "ADMIN"),
    confirmDuplicate
);
router.patch(
    "/:id/not-duplicate",
    protect,
    authorize("DISPATCHER", "ADMIN"),
    markNotDuplicate
);

router.get(
    "/possible-duplicates",
    protect,
    authorize("DISPATCHER", "ADMIN"),
    getPossibleDuplicates
);
router.get("/:id", protect, getIncidentById);
router.put("/:id", protect, updateIncident);
router.delete("/:id", protect, deleteIncident);
router.patch(
    "/:id/status",
    protect,
   authorize("DISPATCHER", "ADMIN"),
    updateIncidentStatus
);

router.patch(
    "/:id/assign",
    protect,
    authorize("DISPATCHER", "ADMIN"),
    assignResponseTeam
);


export default router;