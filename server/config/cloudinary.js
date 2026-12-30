import "dotenv/config";
import { v2 as cloudinary } from "cloudinary";

// Let the SDK read CLOUDINARY_URL, including the account's cloud name.
const config = cloudinary.config(true);
export const photosEnabled = Boolean(config.cloud_name && config.api_key && config.api_secret);
export default cloudinary;
