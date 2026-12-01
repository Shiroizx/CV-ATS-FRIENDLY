import { useState } from "react";
import {
    ArrowLeft,
    ArrowRight,
    Camera,
    Crop,
    Plus,
    Trash2,
    Upload,
} from "lucide-react";
import Swal from "sweetalert2";
import {
    createPortfolioItemId,
    PORTFOLIO_MAX_EDUCATION,
    PORTFOLIO_MAX_IMAGES_PER_PROJECT,
    PORTFOLIO_MAX_SKILLS,
    PROJECT_TYPE_PRESETS,
    type PortfolioClosingData,
    type PortfolioCoverData,
    type PortfolioDeckData,
    type PortfolioEducation,
    type PortfolioProjectPage,
} from "../../types/portfolio.ts";
import {
    getDeckTextLimits,
    resolveProjectBentoSlots,
} from "../../lib/portfolioLayout.ts";
import type { ActiveSlideTarget } from "./PortfolioDeckNavigator.tsx";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB input file (akan di-crop & kompres ke <=320KB JPEG)

export interface CropRequestPayload {
    imageUrl: string;
    aspectRatio: number;
    ratioLabel: string;
    targetLabel: string;
    shape: "rounded" | "square";
    onComplete: (croppedDataUrl: string) => void;
}

interface PortfolioPageEditorProps {
    deck: PortfolioDeckData;
    activeTarget: ActiveSlideTarget;
    onUpdateCover: (nextCover: PortfolioCoverData) => void;
    onUpdateProject: (projectId: string, updater: (prev: PortfolioProjectPage) => PortfolioProjectPage) => void;
    onUpdateClosing: (nextClosing: PortfolioClosingData) => void;
    onOpenCropModal: (req: CropRequestPayload) => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : "");
        reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
        reader.readAsDataURL(file);
    });
}

function validateImageFile(file: File): boolean {
    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
        Swal.fire({
            icon: "error",
            title: "Format Gambar Tidak Didukung",
            text: "Gunakan gambar berformat PNG, JPG, JPEG, atau WebP.",
        });
        return false;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
        Swal.fire({
            icon: "error",
            title: "Ukuran File Terlalu Besar",
            text: "Ukuran file maksimal adalah 5 MB sebelum di-crop.",
        });
        return false;
    }
    return true;
}

/**
 * Formulir terfokus untuk mengedit satu halaman aktif (Sampul Diri, Proyek Bento, atau Penutup).
 */
export default function PortfolioPageEditor({
    deck,
    activeTarget,
    onUpdateCover,
    onUpdateProject,
    onUpdateClosing,
    onOpenCropModal,
}: PortfolioPageEditorProps) {
    const [skillDraft, setSkillDraft] = useState("");
    const limits = getDeckTextLimits(deck.pageConfig);

    const inputClass =
        "w-full px-3.5 py-2.5 text-sm text-zinc-900 bg-white border border-zinc-200 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors placeholder:text-zinc-400";
    const labelClass = "block text-xs font-semibold text-zinc-700 mb-1.5";

    // ======== COVER EDITOR ========
    if (activeTarget.type === "cover") {
        const { cover } = deck;

        const setCoverField = <K extends keyof PortfolioCoverData>(field: K, value: PortfolioCoverData[K]) => {
            onUpdateCover({ ...cover, [field]: value });
        };

        const handleSelectCoverPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file || !validateImageFile(file)) return;
            const rawUrl = await readFileAsDataUrl(file);
            onOpenCropModal({
                imageUrl: rawUrl,
                aspectRatio: 1,
                ratioLabel: "1:1",
                targetLabel: "Foto Profil Sampul",
                shape: "rounded",
                onComplete: (cropped) => setCoverField("profilePhoto", cropped),
            });
        };

        const handleAddSkill = () => {
            const clean = skillDraft.trim();
            if (!clean || cover.skills.length >= PORTFOLIO_MAX_SKILLS) return;
            const duplicate = cover.skills.some((s) => s.toLowerCase() === clean.toLowerCase());
            if (!duplicate) {
                setCoverField("skills", [...cover.skills, clean]);
            }
            setSkillDraft("");
        };

        const handleAddEducation = () => {
            if (cover.education.length >= PORTFOLIO_MAX_EDUCATION) return;
            const next: PortfolioEducation = {
                id: createPortfolioItemId("edu"),
                institution: "",
                degree: "",
                year: "",
            };
            setCoverField("education", [...cover.education, next]);
        };

        return (
            <div className="space-y-6">
                <div className="border-b border-zinc-200/80 pb-4">
                    <span className="font-home-mono text-[11px] font-semibold uppercase tracking-wider text-blue-600">
                        Halaman 01 · Sampul &amp; Identitas
                    </span>
                    <h2 className="font-home-display text-lg font-bold text-zinc-950 mt-0.5">
                        Informasi Diri &amp; Judul Portofolio
                    </h2>
                    <p className="text-xs text-zinc-500 mt-1">
                        Data ini mengisi halaman pembuka deck portofolio Anda.
                    </p>
                </div>

                {/* Foto Profil + Cropper + Hapus */}
                <div className="p-4 rounded-xl bg-zinc-50/80 border border-zinc-200/80 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <div className="w-20 h-20 rounded-xl bg-white border border-zinc-200 overflow-hidden flex items-center justify-center shrink-0">
                        {cover.profilePhoto ? (
                            <img
                                src={cover.profilePhoto}
                                alt="Foto profil"
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <Camera className="w-7 h-7 text-zinc-300" />
                        )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                        <span className="block text-xs font-semibold text-zinc-800">
                            Foto Profil Sampul (Rasio 1:1)
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 hover:border-zinc-300 text-xs font-semibold text-zinc-700 cursor-pointer transition-colors">
                                <Upload className="w-3.5 h-3.5 text-blue-600" />
                                <span>{cover.profilePhoto ? "Ganti Foto" : "Unggah Foto"}</span>
                                <input
                                    type="file"
                                    accept=".jpg,.jpeg,.png,.webp"
                                    onChange={handleSelectCoverPhoto}
                                    className="hidden"
                                />
                            </label>
                            {cover.profilePhoto && (
                                <>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            onOpenCropModal({
                                                imageUrl: cover.profilePhoto,
                                                aspectRatio: 1,
                                                ratioLabel: "1:1",
                                                targetLabel: "Foto Profil Sampul",
                                                shape: "rounded",
                                                onComplete: (cropped) => setCoverField("profilePhoto", cropped),
                                            })
                                        }
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 hover:border-zinc-300 text-xs font-medium text-zinc-700 cursor-pointer transition-colors"
                                    >
                                        <Crop className="w-3.5 h-3.5" />
                                        <span>Atur Crop</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setCoverField("profilePhoto", "")}
                                        aria-label="Hapus foto profil"
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50 text-xs font-medium cursor-pointer transition-colors"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>Hapus</span>
                                    </button>
                                </>
                            )}
                        </div>
                        <p className="text-[11px] text-zinc-500">
                            PNG/JPG/WebP hingga 5 MB. Dipotong presisi otomatis untuk PDF &amp; PPTX.
                        </p>
                    </div>
                </div>

                {/* Identitas Utama */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="cover-fullname" className={labelClass}>
                            Nama Lengkap
                        </label>
                        <input
                            id="cover-fullname"
                            type="text"
                            maxLength={limits.fullName}
                            placeholder="Nadia Kusuma"
                            value={cover.fullName}
                            onChange={(e) => setCoverField("fullName", e.target.value)}
                            className={inputClass}
                        />
                    </div>
                    <div>
                        <label htmlFor="cover-portfolio-title" className={labelClass}>
                            Judul Portofolio
                        </label>
                        <input
                            id="cover-portfolio-title"
                            type="text"
                            maxLength={limits.portfolioTitle}
                            placeholder="Selected Works 2024 - 2026"
                            value={cover.portfolioTitle}
                            onChange={(e) => setCoverField("portfolioTitle", e.target.value)}
                            className={inputClass}
                        />
                    </div>
                </div>

                <div>
                    <label htmlFor="cover-role-title" className={labelClass}>
                        Peran / Spesialisasi Utama
                    </label>
                    <input
                        id="cover-role-title"
                        type="text"
                        maxLength={limits.roleTitle}
                        placeholder="UI/UX Designer & Frontend Developer"
                        value={cover.roleTitle}
                        onChange={(e) => setCoverField("roleTitle", e.target.value)}
                        className={inputClass}
                    />
                </div>

                <div>
                    <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="cover-summary" className="text-xs font-semibold text-zinc-700">
                            Ringkasan Diri
                        </label>
                        <span
                            className={`font-home-mono text-[11px] ${
                                cover.summary.length >= limits.summary ? "text-red-600 font-semibold" : "text-zinc-500"
                            }`}
                        >
                            {cover.summary.length}/{limits.summary}
                        </span>
                    </div>
                    <textarea
                        id="cover-summary"
                        rows={4}
                        maxLength={limits.summary}
                        placeholder="Jelaskan fokus keahlian, pengalaman utama, dan nilai yang Anda tawarkan..."
                        value={cover.summary}
                        onChange={(e) => setCoverField("summary", e.target.value)}
                        className={`${inputClass} min-h-[104px] resize-y`}
                    />
                </div>

                {/* Kontak & Tautan */}
                <div className="pt-2 border-t border-zinc-200/80 space-y-4">
                    <span className="block font-home-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        Kontak &amp; Tautan
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        <div>
                            <label htmlFor="cover-email" className={labelClass}>Email</label>
                            <input
                                id="cover-email"
                                type="email"
                                placeholder="nadia@studio.id"
                                value={cover.email}
                                onChange={(e) => setCoverField("email", e.target.value)}
                                className={inputClass}
                            />
                        </div>
                        <div>
                            <label htmlFor="cover-phone" className={labelClass}>Telepon / WhatsApp</label>
                            <input
                                id="cover-phone"
                                type="tel"
                                placeholder="+62 812-3456-7890"
                                value={cover.phone}
                                onChange={(e) => setCoverField("phone", e.target.value)}
                                className={inputClass}
                            />
                        </div>
                        <div>
                            <label htmlFor="cover-location" className={labelClass}>Lokasi</label>
                            <input
                                id="cover-location"
                                type="text"
                                placeholder="Bandung, Indonesia"
                                value={cover.location}
                                onChange={(e) => setCoverField("location", e.target.value)}
                                className={inputClass}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        <div>
                            <label htmlFor="cover-website" className={labelClass}>Website</label>
                            <input
                                id="cover-website"
                                type="url"
                                placeholder="nadiakusuma.id"
                                value={cover.website || ""}
                                onChange={(e) => setCoverField("website", e.target.value)}
                                className={inputClass}
                            />
                        </div>
                        <div>
                            <label htmlFor="cover-linkedin" className={labelClass}>LinkedIn</label>
                            <input
                                id="cover-linkedin"
                                type="url"
                                placeholder="linkedin.com/in/..."
                                value={cover.linkedin || ""}
                                onChange={(e) => setCoverField("linkedin", e.target.value)}
                                className={inputClass}
                            />
                        </div>
                        <div>
                            <label htmlFor="cover-github" className={labelClass}>GitHub / Portfolio</label>
                            <input
                                id="cover-github"
                                type="url"
                                placeholder="github.com/..."
                                value={cover.github || ""}
                                onChange={(e) => setCoverField("github", e.target.value)}
                                className={inputClass}
                            />
                        </div>
                    </div>
                </div>

                {/* Keahlian Utama */}
                <div className="pt-2 border-t border-zinc-200/80 space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="font-home-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                            Keahlian Utama ({cover.skills.length}/{PORTFOLIO_MAX_SKILLS})
                        </span>
                    </div>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            placeholder="Contoh: Figma, React, Riset Pengguna..."
                            value={skillDraft}
                            disabled={cover.skills.length >= PORTFOLIO_MAX_SKILLS}
                            onChange={(e) => setSkillDraft(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === ",") {
                                    e.preventDefault();
                                    handleAddSkill();
                                }
                            }}
                            className={`${inputClass} flex-1`}
                        />
                        <button
                            type="button"
                            onClick={handleAddSkill}
                            disabled={!skillDraft.trim() || cover.skills.length >= PORTFOLIO_MAX_SKILLS}
                            aria-label="Tambah keahlian"
                            className="px-3.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0 inline-flex items-center gap-1"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Tambah</span>
                        </button>
                    </div>
                    {cover.skills.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {cover.skills.map((skill) => (
                                <span
                                    key={skill}
                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-100 border border-zinc-200 text-xs font-medium text-zinc-800"
                                >
                                    <span>{skill}</span>
                                    <button
                                        type="button"
                                        aria-label={`Hapus keahlian ${skill}`}
                                        onClick={() =>
                                            setCoverField(
                                                "skills",
                                                cover.skills.filter((s) => s !== skill)
                                            )
                                        }
                                        className="text-zinc-400 hover:text-red-600 cursor-pointer"
                                    >
                                        <Trash2 className="w-3 h-3" />
                                    </button>
                                </span>
                            ))}
                        </div>
                    )}
                </div>

                {/* Pendidikan Singkat */}
                <div className="pt-2 border-t border-zinc-200/80 space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="font-home-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                            Pendidikan ({cover.education.length}/{PORTFOLIO_MAX_EDUCATION})
                        </span>
                        <button
                            type="button"
                            onClick={handleAddEducation}
                            disabled={cover.education.length >= PORTFOLIO_MAX_EDUCATION}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-40 cursor-pointer"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Tambah Pendidikan</span>
                        </button>
                    </div>
                    {cover.education.map((edu, idx) => (
                        <div
                            key={edu.id}
                            className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-3"
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-zinc-700">
                                    Pendidikan #{idx + 1}
                                </span>
                                <button
                                    type="button"
                                    aria-label={`Hapus pendidikan ${idx + 1}`}
                                    onClick={() =>
                                        setCoverField(
                                            "education",
                                            cover.education.filter((e) => e.id !== edu.id)
                                        )
                                    }
                                    className="p-1 text-zinc-400 hover:text-red-600 cursor-pointer"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <input
                                    type="text"
                                    placeholder="Institusi / Kampus"
                                    value={edu.institution}
                                    onChange={(e) =>
                                        setCoverField(
                                            "education",
                                            cover.education.map((it) =>
                                                it.id === edu.id ? { ...it, institution: e.target.value } : it
                                            )
                                        )
                                    }
                                    className={inputClass}
                                />
                                <input
                                    type="text"
                                    placeholder="Jurusan / Gelar"
                                    value={edu.degree}
                                    onChange={(e) =>
                                        setCoverField(
                                            "education",
                                            cover.education.map((it) =>
                                                it.id === edu.id ? { ...it, degree: e.target.value } : it
                                            )
                                        )
                                    }
                                    className={inputClass}
                                />
                                <input
                                    type="text"
                                    placeholder="2018 - 2022"
                                    value={edu.year}
                                    onChange={(e) =>
                                        setCoverField(
                                            "education",
                                            cover.education.map((it) =>
                                                it.id === edu.id ? { ...it, year: e.target.value } : it
                                            )
                                        )
                                    }
                                    className={inputClass}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    // ======== CLOSING EDITOR ========
    if (activeTarget.type === "closing") {
        const { closing } = deck;
        const setClosingField = <K extends keyof PortfolioClosingData>(field: K, value: PortfolioClosingData[K]) => {
            onUpdateClosing({ ...closing, [field]: value });
        };

        return (
            <div className="space-y-6">
                <div className="border-b border-zinc-200/80 pb-4">
                    <span className="font-home-mono text-[11px] font-semibold uppercase tracking-wider text-blue-600">
                        Halaman {String(deck.projects.length + 2).padStart(2, "0")} · Penutup
                    </span>
                    <h2 className="font-home-display text-lg font-bold text-zinc-950 mt-0.5">
                        Halaman Penutup &amp; Terima Kasih
                    </h2>
                    <p className="text-xs text-zinc-500 mt-1">
                        Slide terakhir untuk meninggalkan pesan ajakan dan memudahkan rekruter atau klien menghubungi Anda.
                    </p>
                </div>

                <div>
                    <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="closing-headline" className="text-xs font-semibold text-zinc-700">
                            Judul Penutup
                        </label>
                        <span className="font-home-mono text-[11px] text-zinc-500">
                            {closing.headline.length}/{limits.closingHeadline}
                        </span>
                    </div>
                    <input
                        id="closing-headline"
                        type="text"
                        maxLength={limits.closingHeadline}
                        placeholder="Terima Kasih Telah Meninjau"
                        value={closing.headline}
                        onChange={(e) => setClosingField("headline", e.target.value)}
                        className={inputClass}
                    />
                </div>

                <div>
                    <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="closing-message" className="text-xs font-semibold text-zinc-700">
                            Pesan Penutup &amp; Ketersediaan
                        </label>
                        <span
                            className={`font-home-mono text-[11px] ${
                                closing.message.length >= limits.closingMessage ? "text-red-600 font-semibold" : "text-zinc-500"
                            }`}
                        >
                            {closing.message.length}/{limits.closingMessage}
                        </span>
                    </div>
                    <textarea
                        id="closing-message"
                        rows={4}
                        maxLength={limits.closingMessage}
                        placeholder="Sampaikan kesediaan wawancara, kolaborasi, atau catatan singkat penutup..."
                        value={closing.message}
                        onChange={(e) => setClosingField("message", e.target.value)}
                        className={`${inputClass} min-h-[104px] resize-y`}
                    />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="closing-cta-label" className={labelClass}>
                            Teks Tombol Tautan Utama (CTA)
                        </label>
                        <input
                            id="closing-cta-label"
                            type="text"
                            placeholder="Hubungi via Email"
                            value={closing.ctaLabel || ""}
                            onChange={(e) => setClosingField("ctaLabel", e.target.value)}
                            className={inputClass}
                        />
                    </div>
                    <div>
                        <label htmlFor="closing-cta-url" className={labelClass}>
                            Tujuan Tautan (URL atau mailto:)
                        </label>
                        <input
                            id="closing-cta-url"
                            type="text"
                            placeholder="mailto:nadia@studio.id atau https://..."
                            value={closing.ctaUrl || ""}
                            onChange={(e) => setClosingField("ctaUrl", e.target.value)}
                            className={inputClass}
                        />
                    </div>
                </div>

                <label className="p-4 rounded-xl bg-zinc-50 border border-zinc-200/80 flex items-center justify-between gap-3 cursor-pointer">
                    <div>
                        <span className="block text-sm font-semibold text-zinc-800">
                            Tampilkan ulang kartu kontak dari Sampul
                        </span>
                        <span className="block text-xs text-zinc-500 mt-0.5">
                            Email, telepon, lokasi, website, LinkedIn, &amp; GitHub muncul rapi sebagai grid kartu di halaman penutup.
                        </span>
                    </div>
                    <input
                        type="checkbox"
                        checked={closing.repeatContacts}
                        onChange={(e) => setClosingField("repeatContacts", e.target.checked)}
                        className="w-4 h-4 accent-blue-600 rounded cursor-pointer shrink-0"
                    />
                </label>
            </div>
        );
    }

    // ======== PROJECT BENTO EDITOR ========
    const projectIndex = deck.projects.findIndex((p) => p.id === activeTarget.projectId);
    const project = projectIndex >= 0 ? deck.projects[projectIndex] : deck.projects[0];

    if (!project) {
        return (
            <div className="p-6 text-center text-sm text-zinc-500">
                Belum ada halaman proyek. Klik &ldquo;Tambah Halaman Porto&rdquo; di panel kiri.
            </div>
        );
    }

    const activeBentoSlots = resolveProjectBentoSlots(deck.pageConfig, project.images.length);
    const nextBentoSlots = resolveProjectBentoSlots(
        deck.pageConfig,
        Math.min(PORTFOLIO_MAX_IMAGES_PER_PROJECT, project.images.length + 1)
    );

    const setProjField = <K extends keyof PortfolioProjectPage>(field: K, value: PortfolioProjectPage[K]) => {
        onUpdateProject(project.id, (prev) => ({ ...prev, [field]: value }));
    };

    const handleUploadBentoImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file || !validateImageFile(file)) return;
        if (project.images.length >= PORTFOLIO_MAX_IMAGES_PER_PROJECT) return;

        const targetSlot =
            nextBentoSlots[project.images.length] ||
            nextBentoSlots[nextBentoSlots.length - 1];
        const rawUrl = await readFileAsDataUrl(file);

        onOpenCropModal({
            imageUrl: rawUrl,
            aspectRatio: targetSlot ? targetSlot.aspectRatio : 16 / 10,
            ratioLabel: targetSlot ? targetSlot.ratioLabel : "16:10",
            targetLabel: targetSlot
                ? `Gambar ${project.images.length + 1} · ${targetSlot.roleLabel}`
                : "Gambar Proyek",
            shape: "square",
            onComplete: (cropped) => {
                onUpdateProject(project.id, (prev) => ({
                    ...prev,
                    images: [
                        ...prev.images,
                        { id: createPortfolioItemId("img"), url: cropped, caption: "" },
                    ],
                }));
            },
        });
    };

    return (
        <div className="space-y-6">
            <div className="border-b border-zinc-200/80 pb-4">
                <span className="font-home-mono text-[11px] font-semibold uppercase tracking-wider text-blue-600">
                    Halaman {String(projectIndex + 2).padStart(2, "0")} · Detail Karya
                </span>
                <h2 className="font-home-display text-lg font-bold text-zinc-950 mt-0.5">
                    {project.title.trim() || `Proyek #${projectIndex + 1}`}
                </h2>
                <p className="text-xs text-zinc-500 mt-1">
                    Tambahkan 1 s/d 4 gambar untuk menyusun Grid Bento otomatis di halaman ini.
                </p>
            </div>

            {/* Jenis Porto */}
            <div>
                <label htmlFor={`proj-type-${project.id}`} className={labelClass}>
                    Jenis Portofolio
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                    {PROJECT_TYPE_PRESETS.map((preset) => {
                        const selected = project.projectType === preset;
                        return (
                            <button
                                key={preset}
                                type="button"
                                onClick={() => setProjField("projectType", preset)}
                                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                                    selected
                                        ? "bg-blue-600 border-blue-600 text-white"
                                        : "bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                                }`}
                            >
                                {preset}
                            </button>
                        );
                    })}
                </div>
                <input
                    id={`proj-type-${project.id}`}
                    type="text"
                    placeholder="Atau ketik kategori khusus..."
                    value={project.projectType}
                    onChange={(e) => setProjField("projectType", e.target.value)}
                    className={inputClass}
                />
            </div>

            {/* Nama & Datetime */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor={`proj-title-${project.id}`} className="text-xs font-semibold text-zinc-700">
                            Nama Portofolio / Proyek
                        </label>
                        <span className="font-home-mono text-[11px] text-zinc-500">
                            {project.title.length}/{limits.projectTitle}
                        </span>
                    </div>
                    <input
                        id={`proj-title-${project.id}`}
                        type="text"
                        maxLength={limits.projectTitle}
                        placeholder="Sistem Kasir & Inventori Ritel"
                        value={project.title}
                        onChange={(e) => setProjField("title", e.target.value)}
                        className={inputClass}
                    />
                </div>

                <div>
                    <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-semibold text-zinc-700">
                            Waktu / Datetime
                        </span>
                        <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 text-[11px]">
                            <button
                                type="button"
                                onClick={() => setProjField("dateMode", "single")}
                                className={`px-2 py-0.5 rounded-md font-medium cursor-pointer ${
                                    project.dateMode === "single" ? "bg-white text-zinc-900 shadow-2xs" : "text-zinc-500"
                                }`}
                            >
                                1 Bulan
                            </button>
                            <button
                                type="button"
                                onClick={() => setProjField("dateMode", "range")}
                                className={`px-2 py-0.5 rounded-md font-medium cursor-pointer ${
                                    project.dateMode === "range" ? "bg-white text-zinc-900 shadow-2xs" : "text-zinc-500"
                                }`}
                            >
                                Rentang
                            </button>
                        </div>
                    </div>

                    {project.dateMode === "single" ? (
                        <input
                            type="month"
                            aria-label="Bulan dan tahun proyek"
                            value={project.startDate}
                            onChange={(e) => setProjField("startDate", e.target.value)}
                            className={inputClass}
                        />
                    ) : (
                        <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                                <input
                                    type="month"
                                    aria-label="Bulan mulai"
                                    value={project.startDate}
                                    onChange={(e) => setProjField("startDate", e.target.value)}
                                    className={inputClass}
                                />
                                <input
                                    type="month"
                                    aria-label="Bulan selesai"
                                    disabled={Boolean(project.isOngoing)}
                                    value={project.isOngoing ? "" : project.endDate || ""}
                                    onChange={(e) => setProjField("endDate", e.target.value)}
                                    className={`${inputClass} disabled:bg-zinc-100 disabled:text-zinc-400`}
                                />
                            </div>
                            <label className="inline-flex items-center gap-2 text-xs text-zinc-600 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={Boolean(project.isOngoing)}
                                    onChange={(e) => setProjField("isOngoing", e.target.checked)}
                                    className="w-3.5 h-3.5 accent-blue-600 rounded"
                                />
                                <span>Masih berjalan hingga sekarang</span>
                            </label>
                        </div>
                    )}
                </div>
            </div>

            {/* Deskripsi */}
            <div>
                <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor={`proj-desc-${project.id}`} className="text-xs font-semibold text-zinc-700">
                        Deskripsi Proyek
                    </label>
                    <span
                        className={`font-home-mono text-[11px] ${
                            project.description.length >= limits.projectDescription
                                ? "text-red-600 font-semibold"
                                : "text-zinc-500"
                        }`}
                    >
                        {project.description.length}/{limits.projectDescription}
                    </span>
                </div>
                <textarea
                    id={`proj-desc-${project.id}`}
                    rows={4}
                    maxLength={limits.projectDescription}
                    placeholder="Jelaskan masalah yang diselesaikan, peran Anda, proses pengerjaan, dan hasil terukur..."
                    value={project.description}
                    onChange={(e) => setProjField("description", e.target.value)}
                    className={`${inputClass} min-h-[104px] resize-y`}
                />
            </div>

            {/* Galeri Bento Gambar (0..4) */}
            <div className="p-4 rounded-xl bg-zinc-50/90 border border-zinc-200/80 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <span className="block text-xs font-bold text-zinc-900">
                            Galeri Bento Visual ({project.images.length}/{PORTFOLIO_MAX_IMAGES_PER_PROJECT})
                        </span>
                        <span className="block text-[11px] text-zinc-500 mt-0.5">
                            {project.images.length <= 1
                                ? "Unggah lebih dari 1 gambar untuk menyusun Grid Bento otomatis di halaman."
                                : `Menampilkan tata letak Bento ${project.images.length} sel sesuai rasio halaman aktif.`}
                        </span>
                    </div>
                    <label
                        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-all shrink-0 ${
                            project.images.length >= PORTFOLIO_MAX_IMAGES_PER_PROJECT
                                ? "bg-zinc-200 text-zinc-500 cursor-not-allowed"
                                : "bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shadow-2xs"
                        }`}
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>
                            {project.images.length >= PORTFOLIO_MAX_IMAGES_PER_PROJECT
                                ? "Maksimal 4 Gambar"
                                : "Tambah Gambar"}
                        </span>
                        <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp"
                            disabled={project.images.length >= PORTFOLIO_MAX_IMAGES_PER_PROJECT}
                            onChange={handleUploadBentoImage}
                            className="hidden"
                        />
                    </label>
                </div>

                {project.images.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {project.images.map((img, idx) => {
                            const slot = activeBentoSlots[idx];
                            return (
                                <div
                                    key={img.id}
                                    className="bg-white rounded-xl border border-zinc-200/90 p-3 space-y-2.5"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-home-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-zinc-100 text-zinc-700">
                                            Slot {idx + 1} · {slot ? slot.ratioLabel : "Bento"}
                                        </span>
                                        <div className="flex items-center gap-1">
                                            {project.images.length > 1 && (
                                                <>
                                                    <button
                                                        type="button"
                                                        disabled={idx === 0}
                                                        onClick={() =>
                                                            onUpdateProject(project.id, (prev) => {
                                                                const arr = [...prev.images];
                                                                if (idx <= 0) return prev;
                                                                [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                                                                return { ...prev, images: arr };
                                                            })
                                                        }
                                                        aria-label={`Geser gambar ${idx + 1} ke slot sebelumnya`}
                                                        className="p-1 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                                    >
                                                        <ArrowLeft className="w-3 h-3" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={idx === project.images.length - 1}
                                                        onClick={() =>
                                                            onUpdateProject(project.id, (prev) => {
                                                                const arr = [...prev.images];
                                                                if (idx >= arr.length - 1) return prev;
                                                                [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
                                                                return { ...prev, images: arr };
                                                            })
                                                        }
                                                        aria-label={`Geser gambar ${idx + 1} ke slot berikutnya`}
                                                        className="p-1 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                                    >
                                                        <ArrowRight className="w-3 h-3" />
                                                    </button>
                                                </>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onOpenCropModal({
                                                        imageUrl: img.url,
                                                        aspectRatio: slot ? slot.aspectRatio : 16 / 10,
                                                        ratioLabel: slot ? slot.ratioLabel : "16:10",
                                                        targetLabel: `Gambar ${idx + 1} · ${slot?.roleLabel || "Bento"}`,
                                                        shape: "square",
                                                        onComplete: (cropped) =>
                                                            onUpdateProject(project.id, (prev) => ({
                                                                ...prev,
                                                                images: prev.images.map((item) =>
                                                                    item.id === img.id
                                                                        ? { ...item, url: cropped }
                                                                        : item
                                                                ),
                                                            })),
                                                    })
                                                }
                                                aria-label={`Sesuaikan crop gambar ${idx + 1}`}
                                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-[11px] font-medium cursor-pointer"
                                            >
                                                <Crop className="w-3 h-3" />
                                                <span>Crop</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onUpdateProject(project.id, (prev) => ({
                                                        ...prev,
                                                        images: prev.images.filter((item) => item.id !== img.id),
                                                    }))
                                                }
                                                aria-label={`Hapus gambar ${idx + 1}`}
                                                className="p-1 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="w-full h-28 rounded-lg bg-zinc-100 overflow-hidden border border-zinc-200/80">
                                        <img
                                            src={img.url}
                                            alt={img.caption || `Preview gambar ${idx + 1}`}
                                            className="w-full h-full object-cover"
                                        />
                                    </div>

                                    <input
                                        type="text"
                                        maxLength={48}
                                        placeholder="Keterangan singkat gambar (opsional)"
                                        value={img.caption || ""}
                                        onChange={(e) =>
                                            onUpdateProject(project.id, (prev) => ({
                                                ...prev,
                                                images: prev.images.map((item) =>
                                                    item.id === img.id
                                                        ? { ...item, caption: e.target.value }
                                                        : item
                                                ),
                                            }))
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-800 placeholder:text-zinc-400"
                                    />
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Alat & Link */}
            <div>
                <label htmlFor={`proj-tools-${project.id}`} className={labelClass}>
                    Alat / Teknologi (pisahkan dengan koma)
                </label>
                <input
                    id={`proj-tools-${project.id}`}
                    type="text"
                    placeholder="Figma, React, TypeScript, Tailwind CSS"
                    value={project.tools || ""}
                    onChange={(e) => setProjField("tools", e.target.value)}
                    className={inputClass}
                />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <label htmlFor={`proj-demo-${project.id}`} className={labelClass}>
                        Tautan Karya / Live Demo
                    </label>
                    <input
                        id={`proj-demo-${project.id}`}
                        type="url"
                        placeholder="https://proyek.example.id"
                        value={project.projectUrl || ""}
                        onChange={(e) => setProjField("projectUrl", e.target.value)}
                        className={inputClass}
                    />
                </div>
                <div>
                    <label htmlFor={`proj-repo-${project.id}`} className={labelClass}>
                        Tautan Repositori / Kode
                    </label>
                    <input
                        id={`proj-repo-${project.id}`}
                        type="url"
                        placeholder="https://github.com/..."
                        value={project.repositoryUrl || ""}
                        onChange={(e) => setProjField("repositoryUrl", e.target.value)}
                        className={inputClass}
                    />
                </div>
            </div>
        </div>
    );
}
