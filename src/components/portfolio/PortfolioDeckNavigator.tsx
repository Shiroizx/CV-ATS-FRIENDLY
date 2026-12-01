import { ArrowDown, ArrowUp, Copy, Flag, Plus, Trash2, User } from "lucide-react";
import { PORTFOLIO_MAX_PROJECTS, type PortfolioProjectPage } from "../../types/portfolio.ts";

export type ActiveSlideTarget =
    | { type: "cover" }
    | { type: "project"; projectId: string }
    | { type: "closing" };

interface PortfolioDeckNavigatorProps {
    projects: PortfolioProjectPage[];
    activeTarget: ActiveSlideTarget;
    portfolioTitle: string;
    onSelect: (target: ActiveSlideTarget) => void;
    onAddProject: () => void;
    onDuplicateProject: (projectId: string) => void;
    onMoveProject: (projectId: string, direction: "up" | "down") => void;
    onRemoveProject: (projectId: string) => void;
}

/**
 * Panel navigasi slide kiri untuk berpindah antara Sampul Diri, halaman Proyek (1..N), dan Penutup.
 */
export default function PortfolioDeckNavigator({
    projects,
    activeTarget,
    portfolioTitle,
    onSelect,
    onAddProject,
    onDuplicateProject,
    onMoveProject,
    onRemoveProject,
}: PortfolioDeckNavigatorProps) {
    const isCoverActive = activeTarget.type === "cover";
    const isClosingActive = activeTarget.type === "closing";

    return (
        <aside
            aria-label="Navigasi halaman portofolio"
            className="flex flex-col h-full bg-white border-r border-zinc-200/80"
        >
            <div className="px-4 py-3.5 border-b border-zinc-100 flex items-center justify-between gap-2">
                <div>
                    <span className="block font-home-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        Struktur Deck
                    </span>
                    <span className="block text-xs font-semibold text-zinc-800 mt-0.5">
                        {2 + projects.length} Halaman Total
                    </span>
                </div>
                <span className="font-home-mono text-[11px] font-medium px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600">
                    {projects.length}/{PORTFOLIO_MAX_PROJECTS} Porto
                </span>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {/* Page 1: Sampul & Identitas */}
                <button
                    type="button"
                    onClick={() => onSelect({ type: "cover" })}
                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                        isCoverActive
                            ? "bg-blue-50/70 border-blue-600 shadow-2xs"
                            : "bg-white border-zinc-200/80 hover:border-zinc-300"
                    }`}
                >
                    <span
                        className={`font-home-mono text-[11px] font-bold px-1.5 py-0.5 rounded ${
                            isCoverActive ? "bg-blue-600 text-white" : "bg-zinc-100 text-zinc-600"
                        }`}
                    >
                        01
                    </span>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                            <User className={`w-3.5 h-3.5 shrink-0 ${isCoverActive ? "text-blue-600" : "text-zinc-500"}`} />
                            <span className="font-home-display font-bold text-xs text-zinc-950 truncate">
                                Sampul &amp; Profil Diri
                            </span>
                        </div>
                        <span className="block text-[11px] text-zinc-500 truncate mt-0.5">
                            {portfolioTitle.trim() || "Identitas, bio & keahlian"}
                        </span>
                    </div>
                </button>

                {/* Divider Label */}
                <div className="pt-2 pb-1 px-1 flex items-center justify-between">
                    <span className="font-home-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        Halaman Proyek ({projects.length})
                    </span>
                </div>

                {/* Pages 2..N: Proyek */}
                <div className="space-y-2">
                    {projects.map((project, index) => {
                        const isActive =
                            activeTarget.type === "project" && activeTarget.projectId === project.id;
                        const pageNum = String(index + 2).padStart(2, "0");
                        return (
                            <div
                                key={project.id}
                                className={`rounded-xl border transition-all ${
                                    isActive
                                        ? "bg-blue-50/70 border-blue-600 shadow-2xs"
                                        : "bg-white border-zinc-200/80 hover:border-zinc-300"
                                }`}
                            >
                                <button
                                    type="button"
                                    onClick={() => onSelect({ type: "project", projectId: project.id })}
                                    className="w-full text-left p-3 flex items-start gap-2.5 cursor-pointer"
                                >
                                    <span
                                        className={`font-home-mono text-[11px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                                            isActive ? "bg-blue-600 text-white" : "bg-zinc-100 text-zinc-600"
                                        }`}
                                    >
                                        {pageNum}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <span className="block font-home-display font-bold text-xs text-zinc-950 truncate">
                                            {project.title.trim() || `Proyek ${index + 1}`}
                                        </span>
                                        <span className="block text-[11px] text-zinc-500 truncate mt-0.5">
                                            {project.projectType || "Karya"} · {project.images.length}/4 gambar
                                        </span>
                                    </div>
                                </button>

                                {/* Baris aksi urut/duplikasi/hapus */}
                                <div className="px-2.5 pb-2 pt-0.5 flex items-center justify-between gap-1 border-t border-zinc-100/80">
                                    <div className="flex items-center gap-0.5">
                                        <button
                                            type="button"
                                            onClick={() => onMoveProject(project.id, "up")}
                                            disabled={index === 0}
                                            aria-label={`Geser proyek ${index + 1} ke atas`}
                                            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                        >
                                            <ArrowUp className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onMoveProject(project.id, "down")}
                                            disabled={index === projects.length - 1}
                                            aria-label={`Geser proyek ${index + 1} ke bawah`}
                                            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                        >
                                            <ArrowDown className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                    <div className="flex items-center gap-0.5">
                                        <button
                                            type="button"
                                            onClick={() => onDuplicateProject(project.id)}
                                            disabled={projects.length >= PORTFOLIO_MAX_PROJECTS}
                                            aria-label={`Duplikat proyek ${index + 1}`}
                                            title="Duplikat halaman proyek"
                                            className="p-1.5 rounded-lg text-zinc-500 hover:text-blue-600 hover:bg-blue-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                        >
                                            <Copy className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onRemoveProject(project.id)}
                                            aria-label={`Hapus proyek ${index + 1}`}
                                            title="Hapus halaman proyek"
                                            className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Add Project Button */}
                <button
                    type="button"
                    onClick={onAddProject}
                    disabled={projects.length >= PORTFOLIO_MAX_PROJECTS}
                    className="w-full py-2.5 px-3 rounded-xl border border-dashed border-blue-300 bg-blue-50/40 hover:bg-blue-50 text-blue-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                    <Plus className="w-4 h-4" />
                    <span>
                        {projects.length >= PORTFOLIO_MAX_PROJECTS
                            ? `Batas ${PORTFOLIO_MAX_PROJECTS} Proyek`
                            : "Tambah Halaman Porto"}
                    </span>
                </button>

                {/* Final Page: Penutup / Closing */}
                <div className="pt-2">
                    <button
                        type="button"
                        onClick={() => onSelect({ type: "closing" })}
                        className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                            isClosingActive
                                ? "bg-blue-50/70 border-blue-600 shadow-2xs"
                                : "bg-white border-zinc-200/80 hover:border-zinc-300"
                        }`}
                    >
                        <span
                            className={`font-home-mono text-[11px] font-bold px-1.5 py-0.5 rounded ${
                                isClosingActive ? "bg-blue-600 text-white" : "bg-zinc-100 text-zinc-600"
                            }`}
                        >
                            {String(projects.length + 2).padStart(2, "0")}
                        </span>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                                <Flag className={`w-3.5 h-3.5 shrink-0 ${isClosingActive ? "text-blue-600" : "text-zinc-500"}`} />
                                <span className="font-home-display font-bold text-xs text-zinc-950 truncate">
                                    Halaman Penutup
                                </span>
                            </div>
                            <span className="block text-[11px] text-zinc-500 truncate mt-0.5">
                                Ucapan terima kasih &amp; kontak akhir
                            </span>
                        </div>
                    </button>
                </div>
            </div>
        </aside>
    );
}
