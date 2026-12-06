import { randomUUID } from "node:crypto";

export async function uploadCommunityImage(file: File, folder: string) {
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  if (!privateKey) throw new Error("Image uploads are not configured. Add IMAGEKIT_PRIVATE_KEY.");
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const form = new FormData();
  form.set("file", file, `${randomUUID()}.${extension}`);
  form.set("fileName", `${randomUUID()}.${extension}`);
  form.set("folder", folder);
  const response = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}` },
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error("The image could not be uploaded. Please try again.");
  const result = await response.json() as { url?: string };
  if (!result.url) throw new Error("The image service returned an invalid response.");
  return result.url;
}
