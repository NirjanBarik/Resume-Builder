import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import mongoose from "mongoose";
import Resume from "./models/Resume.js";
import { matchResume } from "./services/matcher.js";

const app = express();
const port = Number(process.env.PORT) || 4000;
const host = process.env.HOST || "127.0.0.1";
const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/forma-resume";
const clientOrigins = new Set(
  (process.env.CLIENT_ORIGINS || "").split(",").map((origin) => origin.trim()).filter(Boolean)
);
const rootDirectory = fileURLToPath(new URL("../", import.meta.url));

app.disable("x-powered-by");
app.use(helmet());
app.use(express.json({ limit: "256kb" }));
app.use((request, response, next) => {
  const origin = request.get("Origin");
  if (!origin) return next();

  response.vary("Origin");
  if (!clientOrigins.has(origin)) {
    if (request.method === "OPTIONS") {
      return response.status(403).json({ message: "This origin is not allowed." });
    }
    return next();
  }

  response.setHeader("Access-Control-Allow-Origin", origin);
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (request.method === "OPTIONS") return response.sendStatus(204);
  next();
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many requests. Please wait a moment and try again." }
});
app.use("/api", apiLimiter);

const asyncRoute = (handler) => (request, response, next) => {
  Promise.resolve(handler(request, response, next)).catch(next);
};

function readString(value, field, maxLength, fallback = "") {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "string") {
    const error = new Error(`${field} must be text.`);
    error.status = 400;
    throw error;
  }
  const clean = value.trim();
  if (clean.length > maxLength) {
    const error = new Error(`${field} must be ${maxLength} characters or fewer.`);
    error.status = 400;
    throw error;
  }
  return clean;
}

function readEntries(value, section, fields, limit) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > limit) {
    const error = new Error(`${section} must be a list with no more than ${limit} entries.`);
    error.status = 400;
    throw error;
  }
  return value.map((entry, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      const error = new Error(`${section} entry ${index + 1} is invalid.`);
      error.status = 400;
      throw error;
    }
    return Object.fromEntries(fields.map(([key, maxLength]) => [
      key,
      readString(entry[key], `${section} ${key}`, maxLength)
    ]));
  });
}

function readResumePayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    const error = new Error("Resume data must be an object.");
    error.status = 400;
    throw error;
  }
  const profileInput = body.profile && typeof body.profile === "object" && !Array.isArray(body.profile)
    ? body.profile
    : {};
  if (body.profile !== undefined && (!body.profile || typeof body.profile !== "object" || Array.isArray(body.profile))) {
    const error = new Error("Profile data must be an object.");
    error.status = 400;
    throw error;
  }
  const template = ["modern", "classic", "minimal"].includes(body.template) ? body.template : "modern";
  if (body.template !== undefined && template !== body.template) {
    const error = new Error("Choose a supported resume template.");
    error.status = 400;
    throw error;
  }

  let skills = [];
  if (body.skills !== undefined) {
    if (!Array.isArray(body.skills) || body.skills.length > 50) {
      const error = new Error("Skills must be a list with no more than 50 entries.");
      error.status = 400;
      throw error;
    }
    const uniqueSkills = new Map();
    for (const skill of body.skills) {
      const cleanSkill = readString(skill, "Skill", 60);
      if (cleanSkill) uniqueSkills.set(cleanSkill.toLocaleLowerCase(), cleanSkill);
    }
    skills = [...uniqueSkills.values()];
  }

  return {
    label: readString(profileInput.name, "Name", 100, "Untitled resume") || "Untitled resume",
    profile: {
      name: readString(profileInput.name, "Name", 100),
      title: readString(profileInput.title, "Professional title", 120),
      email: readString(profileInput.email, "Email", 254).toLocaleLowerCase(),
      phone: readString(profileInput.phone, "Phone", 40),
      location: readString(profileInput.location, "Location", 120),
      website: readString(profileInput.website, "Website", 400),
      summary: readString(profileInput.summary, "Summary", 2500)
    },
    jobDescription: readString(body.jobDescription, "Job description", 20000),
    experience: readEntries(body.experience, "Experience", [
      ["role", 120], ["company", 120], ["dates", 80], ["location", 120], ["description", 2500]
    ], 20),
    education: readEntries(body.education, "Education", [
      ["degree", 160], ["school", 160], ["dates", 80], ["location", 120]
    ], 20),
    skills,
    template
  };
}

function validObjectId(id) {
  if (mongoose.isValidObjectId(id)) return true;
  return false;
}

app.get("/api/health", (_request, response) => {
  response.json({
    status: mongoose.connection.readyState === 1 ? "ok" : "database-unavailable",
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected"
  });
});

app.get("/api/resumes", asyncRoute(async (_request, response) => {
  const resumes = await Resume.find().sort({ updatedAt: -1 }).limit(50);
  response.json({ resumes });
}));

app.post("/api/resumes", asyncRoute(async (request, response) => {
  const count = await Resume.countDocuments();
  if (count >= 50) return response.status(409).json({ message: "You can save up to 50 resumes." });
  const data = readResumePayload(request.body);
  const resume = await Resume.create(data);
  response.status(201).json({ resume });
}));

app.get("/api/resumes/:id", asyncRoute(async (request, response) => {
  if (!validObjectId(request.params.id)) return response.status(400).json({ message: "Resume ID is invalid." });
  const resume = await Resume.findById(request.params.id);
  if (!resume) return response.status(404).json({ message: "Resume not found." });
  response.json({ resume });
}));

app.put("/api/resumes/:id", asyncRoute(async (request, response) => {
  if (!validObjectId(request.params.id)) return response.status(400).json({ message: "Resume ID is invalid." });
  const data = readResumePayload(request.body);
  const resume = await Resume.findOneAndUpdate(
    { _id: request.params.id },
    data,
    { new: true, runValidators: true }
  );
  if (!resume) return response.status(404).json({ message: "Resume not found." });
  response.json({ resume });
}));

app.delete("/api/resumes/:id", asyncRoute(async (request, response) => {
  if (!validObjectId(request.params.id)) return response.status(400).json({ message: "Resume ID is invalid." });
  const resume = await Resume.findByIdAndDelete(request.params.id);
  if (!resume) return response.status(404).json({ message: "Resume not found." });
  response.status(204).end();
}));

app.post("/api/match", (request, response) => {
  const jobDescription = readString(request.body?.jobDescription, "Job description", 20000);
  if (!jobDescription.trim()) return response.status(400).json({ message: "Add a job description to check your match." });
  const resume = readResumePayload(request.body?.resume);
  response.json({ match: matchResume(jobDescription, resume) });
});

const buildDirectory = path.resolve(rootDirectory, "dist");
app.use(express.static(buildDirectory));
app.get("*", (request, response, next) => {
  if (request.path.startsWith("/api/")) return next();
  response.sendFile(path.join(buildDirectory, "index.html"), (error) => {
    if (error) next();
  });
});

app.use((error, _request, response, _next) => {
  if (error.code === 11000) return response.status(409).json({ message: "A record with that value already exists." });
  if (error.name === "ValidationError") return response.status(400).json({ message: error.message });
  if (error.name === "CastError") return response.status(400).json({ message: "A request value is invalid." });
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500 ? error.status : 500;
  if (status === 500) console.error("API request failed:", error);
  response.status(status).json({ message: status === 500 ? "Something went wrong. Please try again." : error.message });
});

async function startServer() {
  try {
    // Keep the driver's standard pool defaults until workload measurements justify tuning.
    await mongoose.connect(mongoUri);
    app.listen(port, host, () => {
      console.log(`Forma API ready on http://${host}:${port}`);
    });
  } catch (error) {
    console.error("Could not connect to MongoDB. Check MONGODB_URI and confirm the database is running.");
    console.error(error.message);
    process.exit(1);
  }
}

async function stopServer() {
  await mongoose.disconnect();
  process.exit(0);
}

process.once("SIGINT", stopServer);
process.once("SIGTERM", stopServer);
startServer();
