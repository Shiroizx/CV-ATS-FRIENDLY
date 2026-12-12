import type { CVData } from "../types";
import type { CreativeManagementData } from "../types/creativeManagement";
import type { PortfolioData, PortfolioDeckData } from "../types/portfolio";

export const dummyCVData: CVData = {
    profilePhoto: "",
    fullName: "Budi Santoso",
    email: "budi.santoso@email.com",
    phone: "081234567890",
    linkedin: "linkedin.com/in/budisantoso",
    portfolio: "budisantoso.com",
    address: "Jakarta, Indonesia",
    summary: "Professional Software Engineer dengan pengalaman 3+ tahun mengembangkan aplikasi web berskala besar. Berfokus pada performa, aksesibilitas, dan pengalaman pengguna yang optimal. Mahir bekerja dalam tim lintas fungsi menggunakan metodologi Agile.",
    education: [
        {
            id: "edu1",
            level: "S1",
            field: "Teknik Informatika",
            institution: "Universitas Teknologi Nusantara",
            city: "Jakarta",
            startDate: "2018-08-01",
            endDate: "2022-07-01",
            isCurrentStudy: false,
            gpa: "3.85",
            maxGpa: "4.00",
            description: "Lulus dengan predikat Cum Laude. Aktif dalam himpunan mahasiswa tingkat jurusan."
        }
    ],
    experiences: [
        {
            id: "exp1",
            company: "PT Inovasi Digital",
            position: "Frontend Web Developer",
            employmentType: "Full-time",
            location: "Jakarta",
            startDate: "2022-08-01",
            endDate: "",
            isCurrentJob: true,
            description: "<li>Mengembangkan dashboard internal perusahaan menggunakan React dan TypeScript</li><li>Meningkatkan skor Lighthouse performa dari 65 ke 95</li><li>Mentoring developer junior dalam best-practices frontend</li>"
        }
    ],
    skills: {
        softSkills: "Problem Solving, Komunikasi, Mentoring, Agile, Manajemen Waktu",
        hardSkills: "Web Development, RESTful API, Performance Optimization",
        softwareSkills: "ReactJS, TypeScript, TailwindCSS, Node.js, PostgreSQL, Git"
    },
    bootcamps: [
        {
            id: "boot1",
            name: "Fullstack JavaScript Immersive",
            institution: "Hacktiv8 Indonesia",
            location: "Jakarta",
            startDate: "2022-01-01",
            endDate: "2022-04-01",
            description: "Intensive 16-week bootcamp mempelajari ekosistem JavaScript dari frontend hingga backend."
        }
    ],
    awards: [
        {
            id: "awd1",
            title: "Juara 1 Nasional Hackathon",
            institution: "Kementerian Kominfo",
            year: "2021"
        }
    ],
    hobbies: "Membaca artikel teknologi, Fotografi jalanan, Catur",
    showLinkedinUnderline: false,
    showPortfolioUnderline: false
};

export const dummyCreativeManagementData: CreativeManagementData = {
    profilePhoto: "https://i.pravatar.cc/300?img=11",
    fullName: "Budi Santoso",
    profession: "Frontend Web Developer",
    whatsapp: "0812-3456-7890",
    email: "budi.santoso@email.com",
    location: "Jakarta Selatan, Indonesia",
    linkedin: "linkedin.com/in/budisantoso",
    summary: "<p>Frontend Developer dengan pengalaman 4+ tahun membangun aplikasi web yang cepat dan aksesibel. Terbiasa memimpin tim kecil dan berkolaborasi dengan desainer serta backend. Meningkatkan skor Lighthouse dari 62 menjadi 95.</p>",
    experiences: [
        {
            id: "cex1",
            type: "work",
            company: "PT Inovasi Digital Nusantara",
            position: "Frontend Lead",
            startDate: "2022-08-01",
            endDate: "",
            isCurrentJob: true,
            description: "<ul><li>Memimpin 5 developer membangun dashboard internal untuk 1.200+ pengguna.</li><li>Membuat design system React yang mempercepat pengembangan fitur 35%.</li></ul>"
        },
        {
            id: "cex2",
            type: "work",
            company: "CV Kreasi Teknologi",
            position: "Frontend Developer",
            startDate: "2020-07-01",
            endDate: "2022-07-01",
            isCurrentJob: false,
            description: "<ul><li>Mengembangkan 15+ halaman web responsif untuk klien e-commerce dan fintech.</li><li>Mengintegrasikan REST API dengan Redux Toolkit.</li></ul>"
        }
    ],
    skills: ["ReactJS", "TypeScript", "Next.js", "TailwindCSS", "Node.js", "Git & CI/CD", "Problem Solving", "Kepemimpinan Tim", "Komunikasi Efektif"],
    education: [
        {
            id: "ced1",
            university: "Universitas Teknologi Nusantara",
            major: "S1 Teknik Informatika",
            startDate: "2016-08-01",
            endDate: "2020-07-01",
            description: "<p>Lulus Cum Laude, IPK 3,85. Juara 1 Hackathon Nasional Kominfo 2019.</p>"
        },
        {
            id: "ced2",
            university: "Bootcamp Hacktiv8 Indonesia",
            major: "Full Stack JavaScript",
            startDate: "2020-01-01",
            endDate: "2020-04-01",
            description: "<p>Program intensif 16 minggu, lulus dengan predikat terbaik.</p>"
        }
    ]
};

export const dummyPortfolioData: PortfolioData = {
    profilePhoto: "https://i.pravatar.cc/300?img=5",
    fullName: "Siti Rahmawati",
    title: "UI/UX Designer & Frontend Dev",
    summary: "Saya adalah seorang desainer dan developer web yang antusias menciptakan pengalaman digital yang intuitif dan estetik. Berfokus pada perpaduan antara desain visual yang menarik dengan performa teknis yang andal.",
    email: "siti.rahma@email.com",
    phone: "+62 821-3344-5566",
    location: "Bandung, Indonesia",
    website: "sitirahma.design",
    github: "github.com/sitirahmadesign",
    linkedin: "linkedin.com/in/sitirahmawati",
    projects: [
        {
            id: "proj1",
            title: "Aplikasi E-Commerce 'BeliLokal'",
            category: "UI/UX Design",
            description: "Aplikasi e-commerce yang didesain khusus untuk memberdayakan UMKM lokal dengan antarmuka yang ramah pengguna awam.",
            techStack: "Figma, React Native",
            imageUrl: "https://images.unsplash.com/photo-1512428559087-560fa5ceab42?w=800&q=80",
            projectUrl: "behance.net/belilokal-case-study"
        },
        {
            id: "proj2",
            title: "Dashboard Analitik Crypto",
            category: "Web Development",
            description: "Dashboard web kompleks untuk menampilkan data dari berbagai sumber cryptocurrency secara real-time.",
            techStack: "React, Tailwind, Recharts",
            imageUrl: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&q=80",
            repositoryUrl: "github.com/sitirahmadesign/crypto-dash"
        }
    ],
    skills: ["Figma", "React", "Tailwind CSS", "Adobe XD"],
    education: [
        {
            id: "pedu1",
            degree: "S1 Desain Komunikasi Visual",
            institution: "Institut Seni Indonesia",
            year: "2016 - 2020",
        }
    ],
    themeColor: "#4f46e5"
};

export const dummyPortfolioDeckData: PortfolioDeckData = {
    schemaVersion: 2,
    hasChosenFormat: true,
    pageConfig: {
        orientation: "landscape",
        size: "a4",
        styleId: "swiss_editorial",
        accentColor: "#2563EB",
        palette: {
            primary: "#2563EB",
            secondary: "#475569",
            surface: "#FFFFFF",
            cardSurface: "#F8FAFC",
            text: "#0F172A",
        },
        typography: {
            primaryFont: "plus_jakarta_sans",
            secondaryFont: "inter",
            metaFont: "jetbrains_mono",
        },
        showPageNumbers: true,
        showFooterBrand: true,
    },
    cover: {
        profilePhoto: "https://i.pravatar.cc/300?img=5",
        fullName: "Nadia Kusuma",
        portfolioTitle: "Selected Works 2024 - 2026",
        roleTitle: "Product Designer & Frontend Engineer",
        summary: "Merancang antarmuka web dan aplikasi operasional untuk bisnis retail, SaaS, serta sistem desain internal yang cepat dipelajari dan mudah dipelihara.",
        email: "nadia.kusuma@example.id",
        phone: "+62 821-3344-5566",
        location: "Bandung, Indonesia",
        website: "nadiakusuma.id",
        linkedin: "linkedin.com/in/nadiakusuma",
        github: "github.com/nadiakusuma",
        skills: ["Product Design", "Figma Systems", "React", "TypeScript", "Tailwind CSS", "Usability Testing"],
        education: [
            {
                id: "edu_1",
                institution: "Institut Teknologi Bandung",
                degree: "S1 Desain Produk",
                year: "2017 - 2021",
            },
        ],
    },
    projects: [
        {
            id: "demo_proj_1",
            projectType: "UI/UX Design",
            title: "Kasir & Inventori WarungKini",
            description: "Merombak alur transaksi kasir dan stok harian bagi 420+ pelaku usaha ritel agar proses pencatatan nota turun dari 45 detik menjadi 14 detik.",
            dateMode: "range",
            startDate: "2026-02",
            endDate: "2026-08",
            isOngoing: false,
            tools: "Figma, React Native, Supabase",
            projectUrl: "https://warungkini.example.id",
            repositoryUrl: "",
            images: [
                {
                    id: "dimg_1",
                    url: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=900&q=80",
                    caption: "Ringkasan penjualan harian",
                },
                {
                    id: "dimg_2",
                    url: "https://images.unsplash.com/photo-1512428559087-560fa5ceab42?w=900&q=80",
                    caption: "Alur kasir sentuh cepat",
                },
                {
                    id: "dimg_3",
                    url: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=900&q=80",
                    caption: "Laporan margin stok",
                },
            ],
        },
        {
            id: "demo_proj_2",
            projectType: "Web / App",
            title: "Portal Analitik Logistik Nusantara",
            description: "Membangun dashboard pemantauan pengiriman antarkota dengan filter status real-time dan ekspor rekap mingguan untuk tim operasional.",
            dateMode: "range",
            startDate: "2025-07",
            endDate: "2026-01",
            isOngoing: false,
            tools: "React, TypeScript, Tailwind CSS",
            projectUrl: "https://logistik.example.id",
            repositoryUrl: "https://github.com/nadiakusuma/logistik-portal",
            images: [
                {
                    id: "dimg_4",
                    url: "https://images.unsplash.com/photo-1504868584819-f8e8b4b6d7e3?w=900&q=80",
                    caption: "Peta distribusi armada",
                },
                {
                    id: "dimg_5",
                    url: "https://images.unsplash.com/photo-1553877522-43269d4ea984?w=900&q=80",
                    caption: "Tinjauan metrik pengiriman",
                },
            ],
        },
    ],
    closing: {
        headline: "Mari Berdiskusi Tentang Proyek Anda",
        message: "Saya terbuka untuk posisi Product Designer / Frontend Engineer maupun konsultasi desain sistem aplikasi web.",
        ctaLabel: "Kirim Email Sekarang",
        ctaUrl: "mailto:nadia.kusuma@example.id",
        repeatContacts: true,
    },
};
