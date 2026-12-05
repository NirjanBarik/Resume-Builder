import mongoose from "mongoose";

const experienceSchema = new mongoose.Schema({
  role: { type: String, trim: true, maxlength: 120, default: "" },
  company: { type: String, trim: true, maxlength: 120, default: "" },
  dates: { type: String, trim: true, maxlength: 80, default: "" },
  location: { type: String, trim: true, maxlength: 120, default: "" },
  description: { type: String, trim: true, maxlength: 2500, default: "" }
}, { _id: false });

const educationSchema = new mongoose.Schema({
  degree: { type: String, trim: true, maxlength: 160, default: "" },
  school: { type: String, trim: true, maxlength: 160, default: "" },
  dates: { type: String, trim: true, maxlength: 80, default: "" },
  location: { type: String, trim: true, maxlength: 120, default: "" }
}, { _id: false });

const resumeSchema = new mongoose.Schema({
  label: { type: String, trim: true, maxlength: 100, default: "Untitled resume" },
  profile: {
    name: { type: String, trim: true, maxlength: 100, default: "" },
    title: { type: String, trim: true, maxlength: 120, default: "" },
    email: { type: String, trim: true, lowercase: true, maxlength: 254, default: "" },
    phone: { type: String, trim: true, maxlength: 40, default: "" },
    location: { type: String, trim: true, maxlength: 120, default: "" },
    website: { type: String, trim: true, maxlength: 400, default: "" },
    summary: { type: String, trim: true, maxlength: 2500, default: "" }
  },
  jobDescription: { type: String, maxlength: 20000, default: "" },
  experience: { type: [experienceSchema], default: [], validate: (items) => items.length <= 20 },
  education: { type: [educationSchema], default: [], validate: (items) => items.length <= 20 },
  skills: { type: [{ type: String, trim: true, maxlength: 60 }], default: [], validate: (items) => items.length <= 50 },
  template: { type: String, enum: ["modern", "classic", "minimal"], default: "modern" }
}, { timestamps: true, minimize: false });

resumeSchema.index({ updatedAt: -1 });
resumeSchema.set("toJSON", {
  transform(_document, result) {
    result.id = result._id.toString();
    delete result._id;
    delete result.__v;
    return result;
  }
});

export default mongoose.model("Resume", resumeSchema);
