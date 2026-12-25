import { useEffect, useRef, useState } from "react";
import type { FestivalThemeType } from "../../../components/FestivalBackground";
import { ThreeAtmosphereEngine } from "../three/ThreeAtmosphereEngine";

interface UseThreeAtmosphereOptions {
  theme: FestivalThemeType;
  isMobile: boolean;
  maskUrl?: string | null;
}

/**
 * Connects two ThreeAtmosphereEngine canvases:
 * - backdropCanvasRef (z-[1], behind contrast shade): stars, shooting stars, fireworks, rays (masked)
 * - foregroundCanvasRef (z-[3], above shade): 3D tumbling petals/snow/leaves & soft bokeh
 */
export function useThreeAtmosphere({ theme, isMobile, maskUrl = null }: UseThreeAtmosphereOptions) {
  const backdropCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const foregroundCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const backdropEngineRef = useRef<ThreeAtmosphereEngine | null>(null);
  const foregroundEngineRef = useRef<ThreeAtmosphereEngine | null>(null);
  const isMobileRef = useRef<boolean>(isMobile);
  const [webglReady, setWebglReady] = useState<boolean>(true);

  useEffect(() => {
    isMobileRef.current = isMobile;
    backdropEngineRef.current?.setMobile(isMobile);
    foregroundEngineRef.current?.setMobile(isMobile);
  }, [isMobile]);

  useEffect(() => {
    const bdCanvas = backdropCanvasRef.current;
    const fgCanvas = foregroundCanvasRef.current;
    if (!bdCanvas || !fgCanvas) return;

    const onUnavailable = () => setWebglReady(false);
    const bdEngine = new ThreeAtmosphereEngine(bdCanvas, "backdrop", onUnavailable);
    const fgEngine = new ThreeAtmosphereEngine(fgCanvas, "foreground", onUnavailable);

    bdEngine.setMobile(isMobileRef.current);
    fgEngine.setMobile(isMobileRef.current);
    bdEngine.setTheme(theme);
    fgEngine.setTheme(theme);

    backdropEngineRef.current = bdEngine;
    foregroundEngineRef.current = fgEngine;

    const handlePointerMove = (e: PointerEvent) => {
      if (isMobileRef.current) return;
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = -((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1);
      bdEngine.setPointer(nx, ny);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      bdEngine.dispose();
      fgEngine.dispose();
      backdropEngineRef.current = null;
      foregroundEngineRef.current = null;
    };
  }, []);

  useEffect(() => {
    backdropEngineRef.current?.setTheme(theme);
    foregroundEngineRef.current?.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    backdropEngineRef.current?.setMaskUrl(maskUrl ?? null);
  }, [maskUrl]);

  return {
    backdropCanvasRef,
    foregroundCanvasRef,
    webglReady,
  };
}
