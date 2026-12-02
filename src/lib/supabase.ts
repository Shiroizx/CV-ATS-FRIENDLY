import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    throw new Error("Missing Supabase environment variables");
}

export const supabase = createClient(supabaseUrl, supabaseKey);

const ALLOWED_UPLOAD_IMAGE_MIME: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/webp": "webp",
};

const MAX_UPLOAD_IMAGE_BYTES = 5 * 1024 * 1024;

/**
 * Upload an image file to Supabase Storage and return the public URL.
 * Hanya mengizinkan gambar raster aman (PNG, JPG, WEBP) maksimal 5 MB (menolak SVG).
 */
export async function uploadImage(file: File): Promise<string> {
    const mime = (file.type || "").toLowerCase();
    const ext = ALLOWED_UPLOAD_IMAGE_MIME[mime];
    if (!ext) {
        throw new Error("Format gambar tidak didukung. Gunakan PNG, JPG, atau WEBP.");
    }
    if (file.size > MAX_UPLOAD_IMAGE_BYTES) {
        throw new Error("Ukuran gambar maksimal 5 MB.");
    }

    const {
        data: { user },
    } = await supabase.auth.getUser();
    const ownerPrefix = user?.id ? `${user.id}/uploads` : "uploads";
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const filePath = `${ownerPrefix}/${fileName}`;

    const { error } = await supabase.storage
        .from("portfolio-images")
        .upload(filePath, file, {
            contentType: mime === "image/jpg" ? "image/jpeg" : mime,
            cacheControl: "3600",
            upsert: false,
        });

    if (error) {
        throw new Error(`Upload failed: ${error.message}`);
    }

    const {
        data: { publicUrl },
    } = supabase.storage.from("portfolio-images").getPublicUrl(filePath);

    return publicUrl;
}

/**
 * Delete an image file from Supabase Storage using its public URL.
 */
export async function deleteImage(publicUrl: string): Promise<void> {
    try {
        if (!publicUrl.includes("supabase.co/storage/v1/object/public/portfolio-images/")) {
            return; // Not a supabase url, ignore
        }

        const urlParts = publicUrl.split("/portfolio-images/");
        if (urlParts.length !== 2) return;

        const filePath = urlParts[1];

        const { error } = await supabase.storage
            .from("portfolio-images")
            .remove([filePath]);

        if (error) {
            console.error("Failed to delete old image:", error.message);
        }
    } catch (err) {
        console.error("Error deleting image:", err);
    }
}

/**
 * Upload a base64 data URL to Supabase Storage and return the public URL.
 */
export async function uploadDataUrl(dataUrl: string): Promise<string> {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const ext = blob.type.split("/")[1] || "png";
    const file = new File([blob], `image.${ext}`, { type: blob.type });
    return uploadImage(file);
}
