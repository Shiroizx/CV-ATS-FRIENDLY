import {
    FileCheck,
    Palette,
    Presentation,
    QrCode,
    ScanSearch,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface QuickServiceItem {
    id: string;
    to: string;
    label: string;
    desc: string;
    badge: string;
    badgeTone: 'primary' | 'mint';
    icon: LucideIcon;
}

export interface PillarServiceItem {
    id: string;
    to: string;
    label: string;
    subtitle: string;
    desc: string;
    badge: string;
    badgeTone: 'navy' | 'indigo';
    footerMeta: string;
    ctaLabel: string;
    featured?: boolean;
    icon: LucideIcon;
}

export const SERVICE_QUICK_TOOLS: readonly QuickServiceItem[] = [
    {
        id: 'cek-cv',
        to: '/cek-cv',
        label: 'Cek Kualitas CV',
        desc: 'Audit skor ATS, alur stream teks PDF & saran perbaikan otomatis.',
        badge: 'AI AUDIT',
        badgeTone: 'primary',
        icon: ScanSearch,
    },
    {
        id: 'qr-generator',
        to: '/qr-generator',
        label: 'QR Code & vCard',
        desc: 'Buat QR portofolio berlogo & kartu nama digital vCard dinamis.',
        badge: 'GRATIS',
        badgeTone: 'mint',
        icon: QrCode,
    },
];

export const SERVICE_PILLAR_CARDS: readonly PillarServiceItem[] = [
    {
        id: 'ats-builder',
        to: '/builder',
        label: 'CV ATS Simple',
        subtitle: 'SATU KOLOM · STANDAR HRD',
        desc: 'Susun CV satu kolom bersih bebas tabel bertingkat dengan pratinjau PDF presisi A4, Letter & F4 yang siap lolos portal rekrutmen.',
        badge: 'UTAMA · AKTIF',
        badgeTone: 'navy',
        footerMeta: 'Bebas Watermark',
        ctaLabel: 'Mulai Buat CV ATS',
        featured: true,
        icon: FileCheck,
    },
    {
        id: 'creative-management',
        to: '/builder/creative-management',
        label: 'Creative Management',
        subtitle: 'DUA KOLOM · VISUAL MODERN',
        desc: 'Tata letak dua kolom elegan dengan aksen warna terukur dan foto profil untuk startup, agensi kreatif, hingga lamaran langsung ke HRD.',
        badge: 'POPULER',
        badgeTone: 'indigo',
        footerMeta: 'Format Kreatif',
        ctaLabel: 'Buka Creative CV',
        icon: Palette,
    },
    {
        id: 'portfolio-builder',
        to: '/builder/portfolio',
        label: 'Portfolio Deck',
        subtitle: 'BENTO DECK · EKSPOR 16:9',
        desc: 'Ubah proyek kuliah, magang, atau karya mandiri menjadi slide studi kasus terstruktur siap ekspor ke PDF maupun PowerPoint (PPTX).',
        badge: 'PDF & PPTX',
        badgeTone: 'indigo',
        footerMeta: 'Presentasi Karya',
        ctaLabel: 'Susun Portofolio',
        icon: Presentation,
    },
];
