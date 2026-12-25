import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { getDbStatus, isDbConnected } from "./config/db.js";
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/users.js";
import timesheetRoutes from "./routes/timesheets.js";
import timeOffRequestRoutes from "./routes/timeOffRequests.js";
import inventoryRoutes from "./routes/inventory.js";
import problemLogRoutes from "./routes/problemLogs.js";
import printJobRoutes from "./routes/printJobs.js";
import calendarEventRoutes from "./routes/calendarEvents.js";
import auditLogRoutes from "./routes/auditLogs.js";
import notificationRoutes from "./routes/notifications.js";
import searchRoutes from "./routes/search.js";
import storeRoutes from "./routes/stores.js";
import returnReceiptRoutes from "./routes/returnReceipts.js";
import { requireAuth, type AuthRequest } from "./middleware/auth.js";

const defaultClientOrigins = ["http://localhost:5173", "https://ups-store.vercel.app", "https://stellvado.vercel.app"];
export const app = express();
const allowedOrigins = parseAllowedOrigins(process.env.CLIENT_ORIGIN);
const allowedOriginSet = new Set(allowedOrigins);

app.use(helmet());
const corsOptions: cors.CorsOptions = {
  origin(origin, callback) {
    if (!origin) {
      return callback(null, true);
    }

    return callback(null, allowedOriginSet.has(normalizeOrigin(origin)));
  },
  credentials: true
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
app.use(express.json({ limit: "30mb" }));
app.use(morgan("dev"));

app.get("/", (_req, res) => {
  const frontendUrl = firstPublicOrigin(allowedOrigins);

  res.status(200).json({
    ok: true,
    service: "storeops-api",
    message: "StoreOps API is running. Deploy the React frontend separately and connect it with VITE_API_BASE_URL.",
    health: "/api/health",
    ...(frontendUrl ? { frontend: frontendUrl } : {})
  });
});

app.get("/api/health", (_req, res) => {
  const database = getDbStatus();
  res.status(database.connected ? 200 : 503).json({ ok: database.connected, service: "storeops-api", database });
});

function requireDatabase(_req: express.Request, res: express.Response, next: express.NextFunction) {
  if (isDbConnected()) {
    return next();
  }
  return res.status(503).json({ message: "API is running, but MongoDB is not connected yet. Check MONGODB_URI and Atlas Network Access." });
}

app.use("/api/auth", requireDatabase, authRoutes);
app.use("/api/users", requireDatabase, userRoutes);
app.use("/api/timesheets", requireDatabase, requireAuth, blockOwnerStoreOperations, timesheetRoutes);
app.use("/api/time-off-requests", requireDatabase, requireAuth, blockOwnerStoreOperations, timeOffRequestRoutes);
app.use("/api/inventory", requireDatabase, requireAuth, blockOwnerStoreOperations, inventoryRoutes);
app.use("/api/return-receipts", requireDatabase, requireAuth, blockOwnerStoreOperations, returnReceiptRoutes);
app.use("/api/problem-logs", requireDatabase, requireAuth, blockOwnerStoreOperations, problemLogRoutes);
app.use("/api/print-jobs", requireDatabase, requireAuth, blockOwnerStoreOperations, printJobRoutes);
app.use("/api/calendar-events", requireDatabase, requireAuth, blockOwnerStoreOperations, calendarEventRoutes);
app.use("/api/audit-logs", requireDatabase, auditLogRoutes);
app.use("/api/notifications", requireDatabase, notificationRoutes);
app.use("/api/search", requireDatabase, searchRoutes);
app.use("/api/stores", requireDatabase, storeRoutes);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ message: "Internal server error" });
});

function parseAllowedOrigins(value: string | undefined) {
  const envOrigins = (value || "")
    .split(",")
    .map(normalizeOrigin)
    .filter(Boolean);

  return Array.from(new Set([...defaultClientOrigins.map(normalizeOrigin), ...envOrigins]));
}

function normalizeOrigin(value: string) {
  const withoutAssignment = value.trim().replace(/^CLIENT_ORIGIN\s*=\s*/i, "").trim();
  const withoutQuotes = stripOuterQuotes(withoutAssignment);
  return withoutQuotes.replace(/\/+$/, "");
}

function stripOuterQuotes(value: string) {
  if (value.length < 2) {
    return value;
  }

  const first = value[0];
  const last = value[value.length - 1];
  return (first === '"' && last === '"') || (first === "'" && last === "'") ? value.slice(1, -1).trim() : value;
}

function firstPublicOrigin(origins: string[]) {
  return origins.find((origin) => !origin.includes("localhost") && !origin.includes("127.0.0.1"));
}

function blockOwnerStoreOperations(req: AuthRequest, res: express.Response, next: express.NextFunction) {
  if (req.user?.role === "Owner") {
    return res.status(403).json({ message: "Owner accounts use portfolio, management, and settings only." });
  }
  return next();
}
