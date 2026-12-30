import mongoose from "mongoose";

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String },
    priority: { type: String, default: "Medium" },
    dueDate: { type: Date },
    status: { type: String, default: "Pending" },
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

const Task = mongoose.model("Task", taskSchema);
export default Task;
