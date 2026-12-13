import { Router } from "express";
import { requireAuth, type AuthRequest } from "../middleware/auth.js";
import { Notification } from "../models/Notification.js";

const router = Router();

function visibleNotifications(recipient: string) {
  return {
    recipient,
    type: { $ne: "Message" },
    category: { $ne: "messages" },
    $or: [{ link: { $ne: "/messages" } }, { type: "Request" }]
  };
}

function serializeNotification(notification: InstanceType<typeof Notification>) {
  const data = notification.toObject();
  // Timesheet requests on older deployments sent managers to the former inbox.
  if (data.type === "Request" && data.link === "/messages") data.link = "/timesheets";
  return data;
}

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  const notifications = await Notification.find(visibleNotifications(req.user!.id)).sort({ createdAt: -1 }).limit(40);
  return res.json(notifications.map(serializeNotification));
});

router.patch("/read-all", requireAuth, async (req: AuthRequest, res) => {
  await Notification.updateMany({ ...visibleNotifications(req.user!.id), read: false }, { read: true });
  return res.json({ ok: true });
});

router.patch("/:id/read", requireAuth, async (req: AuthRequest, res) => {
  const notification = await Notification.findOneAndUpdate(
    { ...visibleNotifications(req.user!.id), _id: req.params.id },
    { read: true },
    { new: true }
  );
  if (!notification) {
    return res.status(404).json({ message: "Notification not found" });
  }
  return res.json(serializeNotification(notification));
});

export default router;
