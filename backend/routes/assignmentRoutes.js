const express = require("express");
const controller = require("../controllers/assignmentController");

const router = express.Router();

router.get("/", controller.getAssignments);
router.post("/", controller.createAssignment);
router.get("/:id", controller.getAssignment);
router.put("/:id", controller.updateAssignment);
router.patch("/:id/status", controller.updateStatus);
router.delete("/:id", controller.deleteAssignment);

module.exports = router;
