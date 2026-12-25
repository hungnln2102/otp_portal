import React, { useEffect, useState } from "react";
import "../styles/festival-themes.css";
import { useThreeAtmosphere } from "../features/festivals/hooks/useThreeAtmosphere";

export type FestivalThemeType =
  // MÙA XUÂN
  | "tet-duong-lich"
  | "ong-tao"
  | "tet"
  | "valentine"
  | "nguyen-tieu"
  | "quoc-te-phu-nu"
  | "han-thuc"
  | "gio-to"
  // MÙA HẠ
  | "thong-nhat"
  | "lao-dong"
  | "phat-dan"
  | "thieu-nhi"
  | "doan-ngo"
  | "gia-dinh"
  // MÙA THU
  | "that-tich"
  | "vu-lan"
  | "quoc-khanh"
  | "trung-thu"
  | "phu-nu-vn"
  // MÙA ĐÔNG
  | "halloween"
  | "nha-giao"
  | "qdnd-vn"
  | "giang-sinh"
  // CORE
  | "modern"
  // 4 SEASONS ANIME
  | "season-spring"
  | "season-summer"
  | "season-autumn"
  | "season-winter";

export interface ThemeArtInfo {
  id: number;
  slug: string;
  name: string;
  art: string;
  font: string;
  accent: string;
  rayColor: string;
}

// BỘ TẬP TRUNG TOÀN BỘ 28 THEMES - TẤT CẢ BACKGROUND ĐƯỢC GOM CHUNG VÀO /assets/holidays/
export const THEME_ART_MAP: Record<FestivalThemeType, ThemeArtInfo> = {
  // Mùa Xuân
  "tet-duong-lich": { id: 1, slug: "01", name: "Tết Dương Lịch", art: "/assets/holidays/01.webp", font: "Mavryk Display 01", accent: "#f3d285", rayColor: "rgba(237, 200, 130, 0.4)" },
  "ong-tao": { id: 2, slug: "02", name: "Ông Công Ông Táo", art: "/assets/holidays/02.webp", font: "Mavryk Display 02", accent: "#fdba74", rayColor: "rgba(240, 189, 114, 0.4)" },
  "tet": { id: 3, slug: "03", name: "Tết Nguyên Đán", art: "/assets/holidays/03.webp", font: "Mavryk Display 03", accent: "#ffd66b", rayColor: "rgba(255, 207, 120, 0.4)" },
  "valentine": { id: 4, slug: "04", name: "Valentine", art: "/assets/holidays/04.webp", font: "Mavryk Display 04", accent: "#ff9bb0", rayColor: "rgba(255, 177, 196, 0.4)" },
  "nguyen-tieu": { id: 5, slug: "05", name: "Tết Nguyên Tiêu", art: "/assets/holidays/05.webp", font: "Mavryk Display 05", accent: "#f7d996", rayColor: "rgba(243, 210, 140, 0.4)" },
  "quoc-te-phu-nu": { id: 6, slug: "06", name: "Quốc Tế Phụ Nữ", art: "/assets/holidays/06.webp", font: "Mavryk Display 06", accent: "#f5bdfc", rayColor: "rgba(234, 183, 238, 0.4)" },
  "han-thuc": { id: 7, slug: "07", name: "Tết Hàn Thực", art: "/assets/holidays/07.webp", font: "Mavryk Display 07", accent: "#7bf0dc", rayColor: "rgba(181, 227, 208, 0.4)" },
  "gio-to": { id: 8, slug: "08", name: "Giỗ Tổ Hùng Vương", art: "/assets/holidays/08.webp", font: "Mavryk Display 08", accent: "#edc166", rayColor: "rgba(217, 186, 119, 0.4)" },
  // Mùa Hạ
  "thong-nhat": { id: 9, slug: "09", name: "Thống Nhất Non Sông", art: "/assets/holidays/09.webp", font: "Mavryk Display 09", accent: "#fcd34d", rayColor: "rgba(255, 212, 134, 0.4)" },
  "lao-dong": { id: 10, slug: "10", name: "Quốc Tế Lao Động", art: "/assets/holidays/10.webp", font: "Mavryk Display 10", accent: "#fcd34d", rayColor: "rgba(246, 207, 120, 0.4)" },
  "phat-dan": { id: 11, slug: "11", name: "Đại Lễ Phật Đản", art: "/assets/holidays/11.webp", font: "Mavryk Display 11", accent: "#fde68a", rayColor: "rgba(244, 197, 214, 0.4)" },
  "thieu-nhi": { id: 12, slug: "12", name: "Quốc Tế Thiếu Nhi", art: "/assets/holidays/12.webp", font: "Mavryk Display 12", accent: "#7dd3fc", rayColor: "rgba(255, 220, 156, 0.4)" },
  "doan-ngo": { id: 13, slug: "13", name: "Tết Đoan Ngọ", art: "/assets/holidays/13.webp", font: "Mavryk Display 13", accent: "#86efac", rayColor: "rgba(216, 230, 160, 0.4)" },
  "gia-dinh": { id: 14, slug: "14", name: "Ngày Gia Đình Việt Nam", art: "/assets/holidays/14.webp", font: "Mavryk Display 14", accent: "#93c5fd", rayColor: "rgba(245, 200, 148, 0.4)" },
  // Mùa Thu
  "that-tich": { id: 15, slug: "15", name: "Lễ Thất Tịch", art: "/assets/holidays/15.webp", font: "Mavryk Display 15", accent: "#d8b4fe", rayColor: "rgba(201, 180, 255, 0.4)" },
  "vu-lan": { id: 16, slug: "16", name: "Vu Lan Báo Hiếu", art: "/assets/holidays/16.webp", font: "Mavryk Display 16", accent: "#f5c2e7", rayColor: "rgba(239, 197, 171, 0.4)" },
  "quoc-khanh": { id: 17, slug: "17", name: "Đại Lễ Quốc Khánh", art: "/assets/holidays/17.webp", font: "Mavryk Display 17", accent: "#fcd34d", rayColor: "rgba(255, 210, 139, 0.4)" },
  "trung-thu": { id: 18, slug: "18", name: "Tết Trung Thu", art: "/assets/holidays/18.webp", font: "Mavryk Display 18", accent: "#ffb866", rayColor: "rgba(241, 208, 142, 0.4)" },
  "phu-nu-vn": { id: 19, slug: "19", name: "Phụ Nữ Việt Nam", art: "/assets/holidays/19.webp", font: "Mavryk Display 19", accent: "#ff99c2", rayColor: "rgba(237, 185, 208, 0.4)" },
  // Mùa Đông
  "halloween": { id: 20, slug: "20", name: "Halloween", art: "/assets/holidays/20.webp", font: "Mavryk Display 20", accent: "#ff9238", rayColor: "rgba(241, 184, 119, 0.4)" },
  "nha-giao": { id: 21, slug: "21", name: "Nhà Giáo Việt Nam", art: "/assets/holidays/21.webp", font: "Mavryk Display 21", accent: "#7dd3fc", rayColor: "rgba(196, 216, 239, 0.4)" },
  "qdnd-vn": { id: 22, slug: "22", name: "Ngày Thành Lập QĐND", art: "/assets/holidays/22.webp", font: "Mavryk Display 22", accent: "#6ee7b7", rayColor: "rgba(216, 204, 142, 0.4)" },
  "giang-sinh": { id: 23, slug: "23", name: "Giáng Sinh", art: "/assets/holidays/23.webp", font: "Mavryk Display 23", accent: "#f3c877", rayColor: "rgba(239, 207, 145, 0.4)" },
  // Core
  "modern": { id: 24, slug: "24", name: "Mavryk Cyber Security", art: "/assets/holidays/24.webp", font: "Mavryk Display 24", accent: "#22d3ee", rayColor: "rgba(0, 240, 255, 0.35)" },
  // 4 SEASONS ANIME CINEMATIC
  "season-spring": { id: 101, slug: "season-spring", name: "Xuân Khởi Sắc", art: "/assets/holidays/spring.webp", font: "Mavryk Display 03", accent: "#f9b4cb", rayColor: "rgba(255, 190, 210, 0.45)" },
  "season-summer": { id: 102, slug: "season-summer", name: "Hạ Rực Rỡ", art: "/assets/holidays/summer.webp", font: "Mavryk Display 12", accent: "#7fd7d2", rayColor: "rgba(127, 215, 210, 0.4)" },
  "season-autumn": { id: 103, slug: "season-autumn", name: "Thu Đoàn Viên", art: "/assets/holidays/autumn.webp", font: "Mavryk Display 18", accent: "#f3b875", rayColor: "rgba(255, 185, 100, 0.45)" },
  "season-winter": { id: 104, slug: "season-winter", name: "Đông Ấm Áp", art: "/assets/holidays/winter.webp", font: "Mavryk Display 23", accent: "#a5dcf7", rayColor: "rgba(175, 225, 255, 0.35)" },
};

/**
 * Xử lý URL tĩnh tương thích cả khi mount tại /system/ hoặc root
 * Hỗ trợ tự động phân giải ảnh dọc cho mobile (/assets/holidays/mobile/)
 */
export const resolveArtUrl = (artPath: string, isMobile = false): string => {
  if (!artPath) return "";
  if (artPath.startsWith("http")) return artPath;
  let targetPath = artPath;
  if (isMobile && targetPath.includes("/assets/holidays/")) {
    targetPath = targetPath.replace("/assets/holidays/", "/assets/holidays/mobile/");
  }
  const base = ((import.meta as any).env?.BASE_URL as string) || "/system/";
  const cleanBase = base.endsWith("/") ? base : `${base}/`;
  const cleanPath = targetPath.startsWith("/") ? targetPath.slice(1) : targetPath;
  if (cleanPath.startsWith("system/")) {
    return `/${cleanPath}`;
  }
  return `${cleanBase}${cleanPath}`;
};

const MASKED_DEMO_THEMES = new Set<FestivalThemeType>(["tet", "that-tich"]);

export const resolveMaskUrl = (
  theme: FestivalThemeType,
  artPath: string,
  isMobile = false
): string | null => {
  if (!MASKED_DEMO_THEMES.has(theme) || !artPath.includes("/assets/holidays/")) {
    return null;
  }
  const maskPath = isMobile
    ? artPath.replace("/assets/holidays/", "/assets/holidays/mobile/masks/")
    : artPath.replace("/assets/holidays/", "/assets/holidays/masks/");
  return resolveArtUrl(maskPath, false);
};

interface FestivalBackgroundProps {
  theme: FestivalThemeType;
}

export const FestivalBackground: React.FC<FestivalBackgroundProps> = ({ theme }) => {
  const checkIsMobile = () => {
    if (typeof window === "undefined") return false;
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    return aspect < 0.85;
  };
  const [isMobile, setIsMobile] = useState<boolean>(checkIsMobile);

  useEffect(() => {
    const handleScreenChange = () => setIsMobile(checkIsMobile());
    window.addEventListener("resize", handleScreenChange);
    window.addEventListener("orientationchange", handleScreenChange);
    return () => {
      window.removeEventListener("resize", handleScreenChange);
      window.removeEventListener("orientationchange", handleScreenChange);
    };
  }, []);

  const currentArt = THEME_ART_MAP[theme] || THEME_ART_MAP["tet"];
  const resolvedArt = resolveArtUrl(currentArt.art, isMobile);
  const resolvedMask = resolveMaskUrl(theme, currentArt.art, isMobile);
  const [loadedArt, setLoadedArt] = useState<string>(resolvedArt);
  const [artOpacity, setArtOpacity] = useState<number>(1);

  const { backdropCanvasRef, foregroundCanvasRef, webglReady } = useThreeAtmosphere({
    theme,
    isMobile,
    maskUrl: resolvedMask,
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.style.setProperty("--accent", currentArt.accent);
  }, [theme, currentArt]);

  useEffect(() => {
    const targetUrl = resolveArtUrl(currentArt.art, isMobile);
    if (loadedArt === targetUrl) {
      setArtOpacity(1);
      return;
    }
    setArtOpacity(0.35);
    const img = new Image();
    img.src = targetUrl;
    img.onload = () => {
      setLoadedArt(targetUrl);
      setArtOpacity(1);
    };
    img.onerror = () => {
      const fallbackUrl = resolveArtUrl(currentArt.art, false);
      setLoadedArt(fallbackUrl);
      setArtOpacity(1);
    };
  }, [currentArt.art, isMobile, loadedArt]);

  return (
    <>
      {/* 0. LỚP AMBIENT BACKDROP MỜ ẢO */}
      <div
        className="festival-art-ambient fixed inset-0 pointer-events-none z-0 transition-opacity duration-700 ease-out"
        style={{
          backgroundImage: `url("${loadedArt}")`,
          opacity: artOpacity,
        }}
        aria-hidden="true"
      />

      {/* 1. LỚP TRANH MINH HỌA ANIME CHÍNH (SẮC NÉT, SÁNG RÕ) */}
      <div
        className="festival-art-layer fixed inset-0 w-full h-full pointer-events-none z-[1] transition-opacity duration-700 ease-out"
        style={{
          backgroundImage: `url("${loadedArt}")`,
          opacity: artOpacity,
        }}
      />

      {/* 1.5 LỚP HIỆU ỨNG BẦU TRỜI & ÁNH SÁNG BẬC 1-2 (SAO BĂNG, PHÁO HOA, TIA SÁNG CÓ MASK) */}
      {webglReady && (
        <canvas
          ref={backdropCanvasRef}
          className="fixed inset-0 w-full h-full pointer-events-none z-[1]"
          aria-hidden="true"
        />
      )}

      {/* 2. LỚP PHỦ TƯƠNG PHẢN DỊU NHẸ (KHÔNG DÌM TỐI TRANH) */}
      <div
        className="festival-art-shade fixed inset-0 w-full h-full pointer-events-none z-[2]"
      />

      {/* 3. LỚP HIỆU ỨNG TIỀN CẢNH BẬC 3 (HOA/LÁ/TUYẾT LẬT 3D, BOKEH) */}
      {webglReady && (
        <canvas
          ref={foregroundCanvasRef}
          className="fixed inset-0 w-full h-full pointer-events-none z-[3]"
          aria-hidden="true"
        />
      )}
    </>
  );
};

export default FestivalBackground;
