const mongoose = require("mongoose");

const assignmentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    subject: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      default: ""
    },
    deadline: {
      type: Date,
      required: true
    },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High"],
      default: "Medium"
    },
    status: {
      type: String,
      enum: ["Pending", "Completed"],
      default: "Pending"
    },
    // Safeguard against duplicates: the React form sends one ID per "Save" action.
    // If a request is retried with the same ID, MongoDB's unique index rejects the
    // second insert and the API returns the already-saved document instead.
    clientRequestId: {
      type: String,
      trim: true,
      maxlength: 100,
      unique: true,
      sparse: true
    }
  },
  {
    timestamps: true,
    autoCreate:false
  }
);

module.exports = mongoose.model("Assignment", assignmentSchema);
