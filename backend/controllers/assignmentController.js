const Assignment = require("../models/Assignment");

const PRIORITIES = ["Low", "Medium", "High"];
const STATUSES = ["Pending", "Completed"];
const ID_PATTERN = /^[a-f\d]{24}$/i;

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// "YYYY-MM-DD" is stored as midnight UTC, so the calendar day never shifts with the viewer's timezone.
function parseDeadline(value) {
  if (typeof value !== "string") return null;
  const s = value.trim();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00.000Z`) : new Date(s);
  return Number.isNaN(date.getTime()) ? null : date;
}

function buildValues(body) {
  const b = body || {};
  const errors = [];
  const values = {};

  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (!title) errors.push("Title is required.");
  else if (title.length > 150) errors.push("Title must be 150 characters or fewer.");
  values.title = title;

  const subject = typeof b.subject === "string" ? b.subject.trim() : "";
  if (!subject) errors.push("Subject is required.");
  else if (subject.length > 80) errors.push("Subject must be 80 characters or fewer.");
  values.subject = subject;

  const description = b.description == null ? "" : String(b.description).trim();
  if (description.length > 1000) errors.push("Description must be 1000 characters or fewer.");
  values.description = description;

  const deadline = parseDeadline(b.deadline);
  if (!deadline) errors.push("A valid deadline date is required (YYYY-MM-DD).");
  values.deadline = deadline;

  const priority = b.priority == null || b.priority === "" ? "Medium" : b.priority;
  if (!PRIORITIES.includes(priority)) errors.push(`Priority must be one of: ${PRIORITIES.join(", ")}.`);
  values.priority = priority;

  const status = b.status == null || b.status === "" ? "Pending" : b.status;
  if (!STATUSES.includes(status)) errors.push(`Status must be one of: ${STATUSES.join(", ")}.`);
  values.status = status;

  return { errors, values };
}

const badRequest = (res, errors) =>
  res.status(400).json({ success: false, message: errors.join(" "), errors });

const invalidId = (res) =>
  res.status(400).json({ success: false, message: "Invalid assignment ID." });

exports.getAssignments = asyncHandler(async (req, res) => {
  const assignments = await Assignment.find().sort({ deadline: 1, createdAt: -1 });
  res.status(200).json({ success: true, count: assignments.length, data: assignments });
});

exports.getAssignment = asyncHandler(async (req, res) => {
  if (!ID_PATTERN.test(req.params.id)) return invalidId(res);
  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) return res.status(404).json({ success: false, message: "Assignment not found." });
  res.status(200).json({ success: true, data: assignment });
});

exports.createAssignment = asyncHandler(async (req, res) => {
  const { errors, values } = buildValues(req.body);
  if (errors.length) return badRequest(res, errors);

  const requestId =
    typeof (req.body || {}).clientRequestId === "string" ? req.body.clientRequestId.trim() : "";
  if (requestId.length > 100) return badRequest(res, ["clientRequestId must be 100 characters or fewer."]);

  try {
    const assignment = await Assignment.create({
      ...values,
      ...(requestId ? { clientRequestId: requestId } : {})
    });
    return res
      .status(201)
      .json({ success: true, message: "Assignment saved to MongoDB Atlas.", data: assignment });
  } catch (err) {
    // Same clientRequestId seen before => this is a retry of a request that already succeeded.
    if (err && err.code === 11000 && requestId) {
      const existing = await Assignment.findOne({ clientRequestId: requestId });
      if (existing) {
        return res.status(200).json({
          success: true,
          duplicate: true,
          message: "This assignment was already saved. No duplicate was created.",
          data: existing
        });
      }
    }
    throw err;
  }
});

exports.updateAssignment = asyncHandler(async (req, res) => {
  if (!ID_PATTERN.test(req.params.id)) return invalidId(res);
  const { errors, values } = buildValues(req.body);
  if (errors.length) return badRequest(res, errors);

  const assignment = await Assignment.findByIdAndUpdate(req.params.id, values, {
    new: true,
    runValidators: true
  });
  if (!assignment) return res.status(404).json({ success: false, message: "Assignment not found." });
  res.status(200).json({ success: true, message: "Assignment updated in MongoDB Atlas.", data: assignment });
});

exports.updateStatus = asyncHandler(async (req, res) => {
  if (!ID_PATTERN.test(req.params.id)) return invalidId(res);
  const status = (req.body || {}).status;
  if (!STATUSES.includes(status)) return badRequest(res, [`Status must be one of: ${STATUSES.join(", ")}.`]);

  const assignment = await Assignment.findByIdAndUpdate(
    req.params.id,
    { status },
    { new: true, runValidators: true }
  );
  if (!assignment) return res.status(404).json({ success: false, message: "Assignment not found." });
  res.status(200).json({ success: true, message: `Marked as ${status}.`, data: assignment });
});

exports.deleteAssignment = asyncHandler(async (req, res) => {
  if (!ID_PATTERN.test(req.params.id)) return invalidId(res);
  const assignment = await Assignment.findByIdAndDelete(req.params.id);
  if (!assignment) return res.status(404).json({ success: false, message: "Assignment not found." });
  res.status(200).json({ success: true, message: "Assignment deleted from MongoDB Atlas.", data: { _id: assignment._id } });
});
