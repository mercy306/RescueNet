import { Router } from "express";
import {
    registerUser,
    loginUser,
    promoteToDispatcher,
    promoteToResponseTeam,
    getResponseTeams
} from "./auth.controller.js";

import { protect } from "../middleware/auth.middleware.js";
import { authorize } from "../middleware/role.middleware.js";
const router = Router();

router.post("/register", registerUser);
router.post("/login", loginUser);

router.patch(
    "/promote-dispatcher",
    protect,
    authorize("ADMIN"),
    promoteToDispatcher
);
 router.patch(
    "/promote-response-team",
    protect,
    authorize("ADMIN"),
    promoteToResponseTeam
);

router.get(
    "/response-teams",
    protect,
    authorize("DISPATCHER", "ADMIN"),
    getResponseTeams
);

export default router;