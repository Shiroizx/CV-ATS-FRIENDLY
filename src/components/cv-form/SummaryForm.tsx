import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { CVData } from "../../types";
import { CheckCircle2, Circle, FileText, Sparkles } from "lucide-react";
import Swal from "sweetalert2";
import RichTextEditor from "../ui/RichTextEditor";
import { useAuth } from "../../contexts/AuthContext";
import {
  AiButtonProgressContent,
  AiInlineProgressStrip,
} from "../AiProgressLoading";
import { CV_SUMMARY_PROGRESS_STEPS } from "../../lib/aiProgressSteps";
import {
  buildAiCvContext,
  checkAiSummaryPrerequisites,
  runGuardedAiRequest,
} from "../../lib/aiCvService";
import {
  AI_QUOTA_UPDATED_EVENT,
  getRemainingAiQuota,
  type AiQuotaInfo,
} from "../../lib/aiQuota";

interface SummaryFormProps {
  data: CVData;
  onUpdate: <K extends keyof CVData>(field: K, value: CVData[K]) => void;
}

export default function SummaryForm({ data, onUpdate }: SummaryFormProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [aiLoading, setAiLoading] = useState(false);
  const [aiQuota, setAiQuota] = useState<AiQuotaInfo | null>(null);
  const prereq = checkAiSummaryPrerequisites(data);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void getRemainingAiQuota(true).then((info) => {
      if (!cancelled) setAiQuota(info);
    });

    const onUpdated = (ev: Event) => {
      const custom = ev as CustomEvent<AiQuotaInfo>;
      if (custom.detail) setAiQuota(custom.detail);
    };
    window.addEventListener(AI_QUOTA_UPDATED_EVENT, onUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(AI_QUOTA_UPDATED_EVENT, onUpdated);
    };
  }, [user]);

  const redirectToLogin = () => {
    navigate("/login", { state: { from: `${location.pathname}${location.search}` } });
  };

  const handleGenerateAi = async () => {
    if (aiLoading) return;

    if (!user) {
      redirectToLogin();
      return;
    }

    if (!prereq.ready) {
      Swal.fire({
        icon: "info",
        title: "Lengkapi Data Terlebih Dahulu",
        html: `Agar AI dapat merangkum profil yang akurat sesuai keahlian Anda, silakan isi terlebih dahulu:<br/><br/><strong>${prereq.missing.join(
          ", "
        )}</strong><br/><span style="font-size:12px;color:#6b7280;">(Pengalaman, pelatihan, dan penghargaan juga otomatis ikut dirangkum jika sudah diisi.)</span>`,
        confirmButtonText: "Siap, Saya Isi Dulu",
        customClass: {
          popup: "rounded-2xl",
          confirmButton: "px-5 py-2 rounded-xl bg-blue-600 text-white font-semibold",
        },
        buttonsStyling: false,
      });
      return;
    }

    setAiLoading(true);
    try {
      const result = await runGuardedAiRequest({
        params: {
          mode: "summary",
          currentText: data.summary,
          context: buildAiCvContext(data),
        },
        isLoggedIn: Boolean(user),
        userId: user.id,
        onRequireLogin: redirectToLogin,
      });

      if (result) {
        onUpdate("summary", result.text);
        setAiQuota(result.quota);
      }
    } finally {
      setAiLoading(false);
    }
  };

  const visibleQuota = user ? aiQuota : null;

  return (
    <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-1">
        <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-600" />
          Cerita Singkat Tentang Kamu
        </h2>
        <button
          type="button"
          onClick={handleGenerateAi}
          disabled={aiLoading}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-75 self-start sm:self-auto max-w-full ${
            prereq.ready
              ? "bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200"
              : "bg-gray-50 hover:bg-gray-100 text-gray-600 border-gray-200"
          }`}
        >
          {aiLoading ? (
            <AiButtonProgressContent active={aiLoading} steps={CV_SUMMARY_PROGRESS_STEPS} />
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Rangkum Otomatis dengan AI</span>
            </>
          )}
        </button>
      </div>
      <p className="text-xs text-gray-500 mb-3">
        Tulis gambaran singkat tentang diri kamu, atau biarkan AI merangkumnya setelah data di bawah terisi.
      </p>

      {/* Indikator Syarat Data & Sisa Kuota AI (Kredit hanya tampil saat user login) */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-gray-500 font-medium">Syarat AI:</span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
              prereq.checks.hasName
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-gray-50 text-gray-500 border-gray-200"
            }`}
          >
            {prereq.checks.hasName ? <CheckCircle2 className="w-3 h-3" /> : <Circle className="w-3 h-3" />}
            Nama
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
              prereq.checks.hasEducation
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-gray-50 text-gray-500 border-gray-200"
            }`}
          >
            {prereq.checks.hasEducation ? <CheckCircle2 className="w-3 h-3" /> : <Circle className="w-3 h-3" />}
            Pendidikan
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
              prereq.checks.hasSkills
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-gray-50 text-gray-500 border-gray-200"
            }`}
          >
            {prereq.checks.hasSkills ? <CheckCircle2 className="w-3 h-3" /> : <Circle className="w-3 h-3" />}
            Keahlian (Skills)
          </span>
        </div>

        {visibleQuota && (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border font-medium ${
              visibleQuota.remaining === 0
                ? "bg-red-50 text-red-700 border-red-200"
                : "bg-indigo-50 text-indigo-700 border-indigo-200"
            }`}
          >
            Kredit AI Hari Ini: {visibleQuota.count}/{visibleQuota.max}
          </span>
        )}
      </div>

      <AiInlineProgressStrip active={aiLoading} steps={CV_SUMMARY_PROGRESS_STEPS} />

      <RichTextEditor
        value={data.summary}
        onChange={(value) => onUpdate("summary", value)}
        placeholder="Contoh: Siswa SMK yang tertarik pada dunia teknologi dan kreatif. Aktif di organisasi sekolah dan sering mengikuti lomba desain, konten digital, atau kompetisi lainnya..."
      />
    </section>
  );
}
