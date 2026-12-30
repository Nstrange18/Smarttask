import mongoose from "mongoose";

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String },
    priority: { type: String, default: "Medium" },
    dueDate: { type: Date },
    status: { type: String, default: "Pending" },
    repeat: { type: String, enum: ["none", "daily", "weekly", "monthly"], default: "none" },
    repeatDay: { type: Number, min: 1, max: 31 },
    recurrenceSource: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    category: { type: String, default: "", maxlength: 40 },
    tags: { type: [String], default: [] },
    subtasks: { type: [{ title: { type: String, required: true }, done: { type: Boolean, default: false } }], default: [] },

    // Owner of this task.
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

taskSchema.index({ user: 1, recurrenceSource: 1 }, { unique: true, partialFilterExpression: { recurrenceSource: { $type: "objectId" } } });

const Task = mongoose.model("Task", taskSchema);
export default Task;
