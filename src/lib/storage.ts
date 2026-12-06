import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { loadDB } from "./db";
import { HttpError } from "./api";
export const MAX_UPLOAD = 10 * 1024 * 1024;
export const allowedTypes = ["application/pdf", "text/plain", "image/png", "image/jpeg", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/zip"] as const;
export function storage() {
  if (!process.env.S3_BUCKET || !process.env.S3_ACCESS_KEY_ID || !process.env.S3_SECRET_ACCESS_KEY) throw new HttpError(503, "Private file storage is not configured");
  return new S3Client({ region: process.env.S3_REGION || "auto", endpoint: process.env.S3_ENDPOINT, credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY } });
}
export async function uploadUrl(key: string, mime: string) {
  return getSignedUrl(storage(), new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key, ContentType: mime, IfNoneMatch: "*" }), { expiresIn: 300 });
}
export async function inspectUpload(key: string) { return storage().send(new HeadObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key })); }
export async function downloadUrl(key: string, etag: string) {
  if (!etag) throw new HttpError(409, "File version is missing; download is blocked");
  return getSignedUrl(storage(), new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key, IfMatch: etag, ResponseContentDisposition: "attachment" }), { expiresIn: 60 });
}
export function requireOwnedFiles(ids: string[], userId: string) {
  for (const id of ids) {
    const file = loadDB().uploads.find(x => x.id === id && x.ownerId === userId && x.status === "CLEAN");
    if (!file) throw new HttpError(400, "A file is missing, unscanned, or not owned by you");
  }
}
