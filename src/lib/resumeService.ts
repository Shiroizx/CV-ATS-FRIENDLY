import { supabase, deleteImage } from "./supabase";
import { runBulkDelete, type BulkDeleteResult } from "./bulkDelete";
import type { CVData, Experience, Education, Bootcamp, Award } from "../types";
import type { CreativeManagementData } from "../types/creativeManagement";
import {
    normalizePortfolioDeckData,
    type PortfolioData,
    type PortfolioDeckData,
} from "../types/portfolio";
import { extractAllPortfolioImageUrls } from "./portfolioAssets";

export interface SavedResume {
    id: string;
    user_id: string;
    template_type: string;
    resume_name: string;
    hobbies: string;
    created_at: string;
    updated_at: string;
}

// ─── Photo Upload ────────────────────────────────────────────

async function uploadProfilePhoto(
    userId: string,
    resumeId: string,
    base64Data: string
): Promise<string> {
    // base64Data format: "data:image/png;base64,iVBOR..."
    if (!base64Data || !base64Data.startsWith("data:image")) return "";

    const match = base64Data.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
    if (!match) return "";

    const rawMime = match[1].toLowerCase();
    const ext = rawMime === "jpeg" || rawMime === "jpg" ? "jpg" : rawMime;
    const normalizedMime = rawMime === "jpg" ? "jpeg" : rawMime;
    const raw = match[2];

    // Convert base64 to Uint8Array
    const byteString = atob(raw);
    if (byteString.length > 5 * 1024 * 1024) {
        throw new Error("Ukuran foto profil maksimal 5 MB.");
    }
    const bytes = new Uint8Array(byteString.length);
    for (let i = 0; i < byteString.length; i++) {
        bytes[i] = byteString.charCodeAt(i);
    }

    const filePath = `${userId}/${resumeId}.${ext}`;

    const { error } = await supabase.storage
        .from("profile-photos")
        .upload(filePath, bytes, {
            contentType: `image/${normalizedMime}`,
            upsert: true,
        });

    if (error) {
        console.error("Photo upload error:", error);
        return "";
    }

    const { data: publicData } = supabase.storage
        .from("profile-photos")
        .getPublicUrl(filePath);

    return publicData.publicUrl;
}

async function deleteProfilePhoto(userId: string, resumeId: string): Promise<void> {
    // Try common extensions
    const exts = ["png", "jpg", "jpeg", "webp", "gif"];
    const paths = exts.map((ext) => `${userId}/${resumeId}.${ext}`);
    await supabase.storage.from("profile-photos").remove(paths);
}

// ─── Save Resume ─────────────────────────────────────────────

export async function saveResume(
    templateType: string,
    resumeName: string,
    cvData: CVData,
    existingId?: string
): Promise<{ data: SavedResume | null; error: Error | null }> {
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user)
        return { data: null, error: new Error("User must be logged in to save.") };

    try {
        const safeResumeName = (resumeName || "CV Saya").trim().slice(0, 200);
        const safeHobbies = (cvData.hobbies || "").slice(0, 1000);
        let resumeId = existingId;

        // ── Parent row ──────────────────────────────────────
        if (existingId) {
            const { error } = await supabase
                .from("user_resumes")
                .update({
                    resume_name: safeResumeName,
                    hobbies: safeHobbies,
                    updated_at: new Date().toISOString(),
                })
                .eq("id", existingId)
                .eq("user_id", user.id);
            if (error) throw error;
        } else {
            const { data: inserted, error } = await supabase
                .from("user_resumes")
                .insert({
                    user_id: user.id,
                    template_type: templateType.slice(0, 64),
                    resume_name: safeResumeName,
                    hobbies: safeHobbies,
                })
                .select()
                .single();
            if (error) throw error;
            resumeId = inserted.id;
        }

        if (!resumeId) throw new Error("Failed to get resume ID");

        // ── Photo ───────────────────────────────────────────
        let profilePhotoUrl = cvData.profilePhoto;
        if (cvData.profilePhoto && cvData.profilePhoto.startsWith("data:image")) {
            profilePhotoUrl = await uploadProfilePhoto(user.id, resumeId, cvData.profilePhoto);
        }

        // ── Personal Info (upsert) ──────────────────────────
        const { error: piErr } = await supabase
            .from("resume_personal_info")
            .upsert(
                {
                    resume_id: resumeId,
                    profile_photo_url: profilePhotoUrl,
                    full_name: cvData.fullName,
                    phone: cvData.phone,
                    email: cvData.email,
                    linkedin: cvData.linkedin,
                    show_linkedin_underline: cvData.showLinkedinUnderline,
                    portfolio: cvData.portfolio,
                    show_portfolio_underline: cvData.showPortfolioUnderline,
                    address: cvData.address,
                    summary: cvData.summary,
                },
                { onConflict: "resume_id" }
            );
        if (piErr) throw piErr;

        // ── Skills (upsert) ─────────────────────────────────
        const { error: skErr } = await supabase
            .from("resume_skills")
            .upsert(
                {
                    resume_id: resumeId,
                    soft_skills: cvData.skills.softSkills,
                    hard_skills: cvData.skills.hardSkills,
                    software_skills: cvData.skills.softwareSkills,
                },
                { onConflict: "resume_id" }
            );
        if (skErr) throw skErr;

        // ── Education (delete + re-insert) ──────────────────
        await supabase.from("resume_education").delete().eq("resume_id", resumeId);
        if (cvData.education.length > 0) {
            const rows = cvData.education.map((e, i) => ({
                resume_id: resumeId,
                level: e.level,
                field: e.field,
                institution: e.institution,
                city: e.city,
                start_date: e.startDate,
                end_date: e.endDate,
                is_current_study: e.isCurrentStudy,
                gpa: e.gpa || "",
                max_gpa: e.maxGpa || "",
                description: e.description || "",
                sort_order: i,
            }));
            const { error } = await supabase.from("resume_education").insert(rows);
            if (error) throw error;
        }

        // ── Experiences (delete + re-insert) ─────────────────
        await supabase.from("resume_experiences").delete().eq("resume_id", resumeId);
        if (cvData.experiences.length > 0) {
            const rows = cvData.experiences.map((e, i) => ({
                resume_id: resumeId,
                company: e.company,
                position: e.position,
                employment_type: e.employmentType,
                location: e.location,
                start_date: e.startDate,
                end_date: e.endDate,
                is_current_job: e.isCurrentJob,
                description: e.description,
                sort_order: i,
            }));
            const { error } = await supabase.from("resume_experiences").insert(rows);
            if (error) throw error;
        }

        // ── Bootcamps (delete + re-insert) ───────────────────
        await supabase.from("resume_bootcamps").delete().eq("resume_id", resumeId);
        if (cvData.bootcamps.length > 0) {
            const rows = cvData.bootcamps.map((e, i) => ({
                resume_id: resumeId,
                name: e.name,
                institution: e.institution,
                location: e.location,
                start_date: e.startDate,
                end_date: e.endDate,
                description: e.description || "",
                sort_order: i,
            }));
            const { error } = await supabase.from("resume_bootcamps").insert(rows);
            if (error) throw error;
        }

        // ── Awards (delete + re-insert) ──────────────────────
        await supabase.from("resume_awards").delete().eq("resume_id", resumeId);
        if (cvData.awards.length > 0) {
            const rows = cvData.awards.map((a, i) => ({
                resume_id: resumeId,
                title: a.title,
                institution: a.institution,
                year: a.year,
                sort_order: i,
            }));
            const { error } = await supabase.from("resume_awards").insert(rows);
            if (error) throw error;
        }

        // Return the parent resume row
        const { data: result, error: fetchErr } = await supabase
            .from("user_resumes")
            .select("*")
            .eq("id", resumeId)
            .single();

        if (fetchErr) throw fetchErr;
        return { data: result, error: null };
    } catch (err: unknown) {
        return { data: null, error: err instanceof Error ? err : new Error(String(err)) };
    }
}

// ─── Get All Resumes (list) ──────────────────────────────────

export async function getUserResumes(): Promise<{
    data: SavedResume[] | null;
    error: Error | null;
}> {
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { data: null, error: new Error("User not logged in.") };

    const { data, error } = await supabase
        .from("user_resumes")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });

    return { data, error };
}

// ─── Get Resume By ID → reconstruct CVData ───────────────────

export async function getResumeById(
    id: string
): Promise<{ data: (SavedResume & { cv_data: CVData }) | null; error: Error | null }> {
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { data: null, error: new Error("User not logged in.") };

    try {
        // Fetch parent
        const { data: resume, error: rErr } = await supabase
            .from("user_resumes")
            .select("*")
            .eq("id", id)
            .eq("user_id", user.id)
            .single();
        if (rErr || !resume) throw rErr || new Error("Resume not found");

        // Fetch all children in parallel
        const [piRes, eduRes, expRes, bootRes, skRes, awRes] = await Promise.all([
            supabase.from("resume_personal_info").select("*").eq("resume_id", id).single(),
            supabase.from("resume_education").select("*").eq("resume_id", id).order("sort_order"),
            supabase.from("resume_experiences").select("*").eq("resume_id", id).order("sort_order"),
            supabase.from("resume_bootcamps").select("*").eq("resume_id", id).order("sort_order"),
            supabase.from("resume_skills").select("*").eq("resume_id", id).single(),
            supabase.from("resume_awards").select("*").eq("resume_id", id).order("sort_order"),
        ]);

        const pi = piRes.data;
        const skills = skRes.data;

        const cvData: CVData = {
            profilePhoto: pi?.profile_photo_url || "",
            fullName: pi?.full_name || "",
            phone: pi?.phone || "",
            email: pi?.email || "",
            linkedin: pi?.linkedin || "",
            showLinkedinUnderline: pi?.show_linkedin_underline ?? true,
            portfolio: pi?.portfolio || "",
            showPortfolioUnderline: pi?.show_portfolio_underline ?? true,
            address: pi?.address || "",
            summary: pi?.summary || "",
            education: (eduRes.data || []).map((e): Education => ({
                id: String(e.id),
                level: String(e.level || ""),
                field: String(e.field || ""),
                institution: String(e.institution || ""),
                city: String(e.city || ""),
                startDate: String(e.start_date || ""),
                endDate: String(e.end_date || ""),
                isCurrentStudy: Boolean(e.is_current_study),
                gpa: e.gpa ? String(e.gpa) : "",
                maxGpa: e.max_gpa ? String(e.max_gpa) : "",
                description: e.description ? String(e.description) : "",
            })),
            experiences: (expRes.data || []).map((e): Experience => ({
                id: String(e.id),
                company: String(e.company || ""),
                position: String(e.position || ""),
                employmentType: String(e.employment_type || ""),
                location: String(e.location || ""),
                startDate: String(e.start_date || ""),
                endDate: String(e.end_date || ""),
                isCurrentJob: Boolean(e.is_current_job),
                description: String(e.description || ""),
            })),
            bootcamps: (bootRes.data || []).map((e): Bootcamp => ({
                id: String(e.id),
                name: String(e.name || ""),
                institution: String(e.institution || ""),
                location: String(e.location || ""),
                startDate: String(e.start_date || ""),
                endDate: String(e.end_date || ""),
                description: e.description ? String(e.description) : "",
            })),
            skills: {
                softSkills: skills?.soft_skills || "",
                hardSkills: skills?.hard_skills || "",
                softwareSkills: skills?.software_skills || "",
            },
            awards: (awRes.data || []).map((a): Award => ({
                id: String(a.id),
                title: String(a.title || ""),
                institution: String(a.institution || ""),
                year: String(a.year || ""),
            })),
            hobbies: resume.hobbies || "",
        };

        return { data: { ...resume, cv_data: cvData }, error: null };
    } catch (err: unknown) {
        return { data: null, error: err instanceof Error ? err : new Error(String(err)) };
    }
}

// ─── Delete Resume ───────────────────────────────────────────

export async function deleteResume(id: string): Promise<{ error: Error | null }> {
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: new Error("User not logged in.") };

    // Cek apakah resume ini portfolio untuk membersihkan aset pada bucket portfolio-images
    const { data: existing } = await supabase
        .from("user_resumes")
        .select("template_type, portfolio_data")
        .eq("id", id)
        .eq("user_id", user.id)
        .maybeSingle();

    if (existing?.template_type === "portfolio" && existing.portfolio_data) {
        const normalized = normalizePortfolioDeckData(existing.portfolio_data);
        const urls = extractAllPortfolioImageUrls(normalized);
        await Promise.all(urls.map((url) => deleteImage(url)));
    }

    // Delete photo from profile-photos storage
    await deleteProfilePhoto(user.id, id);

    // Delete parent — cascade deletes all children
    const { error } = await supabase
        .from("user_resumes")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

    return { error };
}

/**
 * Menghapus beberapa CV/Portfolio sekaligus beserta aset foto & gambarnya di Storage.
 */
export async function deleteResumesBulk(ids: string[]): Promise<BulkDeleteResult> {
    return runBulkDelete(ids, (id) => id, (id) => deleteResume(id));
}

// ─── Creative Management: Save Resume ────────────────────────

export async function saveCreativeManagementResume(
    resumeName: string,
    cmData: CreativeManagementData,
    existingId?: string
): Promise<{ data: SavedResume | null; error: Error | null }> {
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user)
        return { data: null, error: new Error("User must be logged in to save.") };

    try {
        let resumeId = existingId;

        // ── Parent row ──────────────────────────────────────
        if (existingId) {
            const { error } = await supabase
                .from("user_resumes")
                .update({
                    resume_name: resumeName,
                    updated_at: new Date().toISOString(),
                })
                .eq("id", existingId)
                .eq("user_id", user.id);
            if (error) throw error;
        } else {
            const { data: inserted, error } = await supabase
                .from("user_resumes")
                .insert({
                    user_id: user.id,
                    template_type: "creative_management",
                    resume_name: resumeName,
                })
                .select()
                .single();
            if (error) throw error;
            resumeId = inserted.id;
        }

        if (!resumeId) throw new Error("Failed to get resume ID");

        // ── Photo ───────────────────────────────────────────
        let profilePhotoUrl = cmData.profilePhoto;
        if (cmData.profilePhoto && cmData.profilePhoto.startsWith("data:image")) {
            profilePhotoUrl = await uploadProfilePhoto(user.id, resumeId, cmData.profilePhoto);
        }

        // ── Store entire CM data as JSON ─────────────────────
        const dataToStore: CreativeManagementData = {
            ...cmData,
            profilePhoto: profilePhotoUrl,
        };
        if (new TextEncoder().encode(JSON.stringify(dataToStore)).length > 262144) {
            throw new Error("Ukuran data CV melebihi batas maksimum 256 KB. Ringkas teks atau kompres foto Anda.");
        }

        const { error: cmErr } = await supabase
            .from("user_resumes")
            .update({ cm_data: dataToStore })
            .eq("id", resumeId)
            .eq("user_id", user.id);
        if (cmErr) throw cmErr;

        // Return the parent resume row
        const { data: result, error: fetchErr } = await supabase
            .from("user_resumes")
            .select("*")
            .eq("id", resumeId)
            .single();

        if (fetchErr) throw fetchErr;
        return { data: result, error: null };
    } catch (err: unknown) {
        return { data: null, error: err instanceof Error ? err : new Error(String(err)) };
    }
}

// ─── Creative Management: Get Resume By ID ───────────────────

export async function getCreativeManagementResumeById(
    id: string
): Promise<{ data: (SavedResume & { cm_data: CreativeManagementData }) | null; error: Error | null }> {
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { data: null, error: new Error("User not logged in.") };

    try {
        const { data: resume, error } = await supabase
            .from("user_resumes")
            .select("*")
            .eq("id", id)
            .eq("user_id", user.id)
            .single();

        if (error || !resume) throw error || new Error("Resume not found");
        if (resume.template_type !== "creative_management") {
            throw new Error("Resume is not a Creative Management template");
        }

        return {
            data: {
                ...resume,
                cm_data: resume.cm_data as CreativeManagementData,
            },
            error: null,
        };
    } catch (err: unknown) {
        return { data: null, error: err instanceof Error ? err : new Error(String(err)) };
    }
}

// ─── Portfolio: Image Upload Helper ──────────────────────────

async function uploadPortfolioImage(
    userId: string,
    resumeId: string,
    imageKey: string,
    base64Data: string
): Promise<string> {
    if (!base64Data || !base64Data.startsWith("data:image")) return "";

    const match = base64Data.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
    if (!match) {
        throw new Error("Format gambar tidak diizinkan (hanya PNG, JPG, atau WEBP).");
    }

    const rawMimeSub = match[1].toLowerCase();
    const ext = rawMimeSub === "jpeg" || rawMimeSub === "jpg" ? "jpg" : rawMimeSub;
    const normalizedMime = rawMimeSub === "jpg" ? "jpeg" : rawMimeSub;
    const raw = match[2];

    const byteString = atob(raw);
    if (byteString.length > 5 * 1024 * 1024) {
        throw new Error("Ukuran gambar portofolio maksimal 5 MB.");
    }
    const bytes = new Uint8Array(byteString.length);
    for (let i = 0; i < byteString.length; i++) {
        bytes[i] = byteString.charCodeAt(i);
    }

    const filePath = `${userId}/${resumeId}/${imageKey}_${Date.now()}.${ext}`;

    const { error } = await supabase.storage
        .from("portfolio-images")
        .upload(filePath, bytes, {
            contentType: `image/${normalizedMime}`,
            upsert: false,
        });

    if (error) {
        console.error("Portfolio image upload error:", error);
        throw new Error(`Gagal mengunggah gambar portofolio: ${error.message}`);
    }

    const { data: publicData } = supabase.storage
        .from("portfolio-images")
        .getPublicUrl(filePath);

    return publicData.publicUrl;
}

// ─── Portfolio: Save Resume ──────────────────────────────────

export async function savePortfolioResume(
    resumeName: string,
    portfolioData: PortfolioDeckData | PortfolioData,
    existingId?: string
): Promise<{ data: (SavedResume & { portfolio_data: PortfolioDeckData }) | null; error: Error | null }> {
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user)
        return { data: null, error: new Error("User must be logged in to save.") };

    try {
        const normalizedInput = normalizePortfolioDeckData(portfolioData, { markFormatChosen: true });
        let resumeId = existingId;
        let previousUrls: string[] = [];

        // ── Parent row ──────────────────────────────────────
        if (existingId) {
            const { data: prevRow } = await supabase
                .from("user_resumes")
                .select("portfolio_data")
                .eq("id", existingId)
                .eq("user_id", user.id)
                .maybeSingle();

            if (prevRow?.portfolio_data) {
                previousUrls = extractAllPortfolioImageUrls(
                    normalizePortfolioDeckData(prevRow.portfolio_data)
                );
            }

            const { error } = await supabase
                .from("user_resumes")
                .update({
                    resume_name: resumeName,
                    updated_at: new Date().toISOString(),
                })
                .eq("id", existingId)
                .eq("user_id", user.id);
            if (error) throw error;
        } else {
            const { data: inserted, error } = await supabase
                .from("user_resumes")
                .insert({
                    user_id: user.id,
                    template_type: "portfolio",
                    resume_name: resumeName,
                })
                .select()
                .single();
            if (error) throw error;
            resumeId = inserted.id;
        }

        if (!resumeId) throw new Error("Failed to get resume ID");

        // ── Upload cover profile photo if base64 ────────────
        let profilePhotoUrl = normalizedInput.cover.profilePhoto;
        if (profilePhotoUrl && profilePhotoUrl.startsWith("data:image")) {
            profilePhotoUrl = await uploadPortfolioImage(
                user.id,
                resumeId,
                "cover",
                profilePhotoUrl
            );
        }

        // ── Upload bento project images using stable IDs ────
        const processedProjects = await Promise.all(
            normalizedInput.projects.map(async (project) => {
                const uploadedImages = await Promise.all(
                    project.images.map(async (img) => {
                        let url = img.url || "";
                        if (url.startsWith("data:image")) {
                            url = await uploadPortfolioImage(
                                user.id,
                                resumeId,
                                `proj_${project.id}_${img.id}`,
                                url
                            );
                        }
                        return { ...img, url };
                    })
                );
                return { ...project, images: uploadedImages };
            })
        );

        const dataToStore: PortfolioDeckData = {
            ...normalizedInput,
            hasChosenFormat: true,
            cover: {
                ...normalizedInput.cover,
                profilePhoto: profilePhotoUrl,
            },
            projects: processedProjects,
        };

        if (new TextEncoder().encode(JSON.stringify(dataToStore)).length > 524288) {
            throw new Error("Ukuran data portofolio melebihi batas maksimum 512 KB. Ringkas teks atau kurangi jumlah slide.");
        }

        const { error: pdErr } = await supabase
            .from("user_resumes")
            .update({ portfolio_data: dataToStore })
            .eq("id", resumeId)
            .eq("user_id", user.id);
        if (pdErr) throw pdErr;

        // Bersihkan gambar lama di Storage hanya setelah simpan DB benar-benar sukses
        const nextUrls = extractAllPortfolioImageUrls(dataToStore);
        const obsoleteUrls = previousUrls.filter((oldUrl) => !nextUrls.includes(oldUrl));
        if (obsoleteUrls.length > 0) {
            await Promise.all(obsoleteUrls.map((url) => deleteImage(url)));
        }

        // Return the parent resume row
        const { data: result, error: fetchErr } = await supabase
            .from("user_resumes")
            .select("*")
            .eq("id", resumeId)
            .single();

        if (fetchErr) throw fetchErr;
        return {
            data: {
                ...result,
                portfolio_data: dataToStore,
            },
            error: null,
        };
    } catch (err: unknown) {
        return { data: null, error: err instanceof Error ? err : new Error(String(err)) };
    }
}

// ─── Portfolio: Get Resume By ID ─────────────────────────────

export async function getPortfolioResumeById(
    id: string
): Promise<{ data: (SavedResume & { portfolio_data: PortfolioDeckData }) | null; error: Error | null }> {
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { data: null, error: new Error("User not logged in.") };

    try {
        const { data: resume, error } = await supabase
            .from("user_resumes")
            .select("*")
            .eq("id", id)
            .eq("user_id", user.id)
            .single();

        if (error || !resume) throw error || new Error("Resume not found");
        if (resume.template_type !== "portfolio") {
            throw new Error("Resume is not a Portfolio template");
        }

        return {
            data: {
                ...resume,
                portfolio_data: normalizePortfolioDeckData(resume.portfolio_data, {
                    markFormatChosen: true,
                }),
            },
            error: null,
        };
    } catch (err: unknown) {
        return { data: null, error: err instanceof Error ? err : new Error(String(err)) };
    }
}
