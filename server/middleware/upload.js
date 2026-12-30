import { randomUUID } from "node:crypto";
import multer from "multer";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import cloudinary, { photosEnabled } from "../config/cloudinary.js";

const storage = photosEnabled ? new CloudinaryStorage({
  cloudinary,
  params: async () => ({
    folder: "smarttask/profiles",
    resource_type: "image",
    format: "jpg",
    public_id: randomUUID(),
  }),
}) : multer.memoryStorage();

const parse = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 2 },
  fileFilter(req, file, done) {
    if (!photosEnabled) return done(new Error("PHOTOS_DISABLED"));
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      return done(new Error("INVALID_FORMAT"));
    }
    done(null, true);
  },
}).single("profilePhoto");

export default function uploadProfile(req, res, next) {
  parse(req, res, error => {
    if (!error) return next();
    if (error.message === "PHOTOS_DISABLED") {
      return res.status(503).json({ message: "Photo uploads are unavailable. Discard the photo to save other changes." });
    }
    if (error.code === "LIMIT_FILE_SIZE") return res.status(413).json({ message: "Choose an image up to 5 MB." });
    return res.status(400).json({ message: "Could not upload photo. Choose a JPG, PNG or WebP image." });
  });
}
