import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  ClampToEdgeWrapping,
  Color,
  LinearFilter,
  Mesh,
  NoColorSpace,
  NormalBlending,
  OrthographicCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  Texture,
  TextureLoader,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import type { FestivalThemeType } from "../../../components/FestivalBackground";
import {
  THEME_ATMOSPHERE_PRESETS,
  type AtmosphereParticleKind,
  type ThemeAtmospherePreset,
} from "./themeEffectsConfig";

export type AtmosphereLayerMode = "backdrop" | "foreground";

const PHYSICAL_PARTICLE_KINDS = new Set<AtmosphereParticleKind>([
  "sakura",
  "apricot",
  "maple",
  "snow",
  "heart",
]);

const RAYS_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const RAYS_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform float uTime;
  uniform vec3 uRayColor;
  uniform float uRayOpacity;
  uniform vec2 uMouse;
  uniform sampler2D uMaskMap;
  uniform float uHasMask;
  uniform vec2 uScreenResolution;
  uniform vec2 uMaskResolution;
  varying vec2 vUv;

  vec2 getCoverUv(vec2 uv, vec2 screenRes, vec2 imageRes) {
    float screenAspect = screenRes.x / max(screenRes.y, 1.0);
    float imageAspect = imageRes.x / max(imageRes.y, 1.0);
    vec2 ratio = vec2(
      min(screenAspect / imageAspect, 1.0),
      min(imageAspect / screenAspect, 1.0)
    );
    return vec2(
      uv.x * ratio.x + (1.0 - ratio.x) * 0.5,
      uv.y * ratio.y + (1.0 - ratio.y) * 0.5
    );
  }

  void main() {
    vec2 uv = vUv;
    float shift = uMouse.x * 0.05;
    float diag = (uv.x + shift) * 0.78 + (1.0 - uv.y) * 0.52;

    float beam1 = pow(max(0.0, sin(diag * 7.5 + uTime * 0.32)), 4.0);
    float beam2 = pow(max(0.0, sin(diag * 13.0 - uTime * 0.21 + 1.4)), 5.0);
    float beam3 = pow(max(0.0, cos(diag * 5.2 + uTime * 0.17)), 3.0);

    float verticalFade = smoothstep(0.0, 0.92, uv.y) * (1.0 - smoothstep(0.88, 1.0, uv.y) * 0.28);
    float intensity = (beam1 * 0.48 + beam2 * 0.38 + beam3 * 0.28) * verticalFade;

    float topGlow = smoothstep(0.30, 1.0, uv.y) * 0.24;
    float alpha = clamp((intensity + topGlow) * uRayOpacity, 0.0, 0.58);

    if (uHasMask > 0.5) {
      vec2 maskUv = clamp(getCoverUv(uv, uScreenResolution, uMaskResolution), 0.001, 0.999);
      float maskVal = texture2D(uMaskMap, maskUv).r;
      float fgOcclusion = 1.0 - smoothstep(0.55, 0.74, maskVal) * 0.88;
      alpha *= fgOcclusion;
    }

    gl_FragColor = vec4(uRayColor, alpha);
  }
`;

const SKY_COMPOSITE_FRAGMENT = /* glsl */ `
  precision mediump float;
  uniform sampler2D uSkyTex;
  uniform sampler2D uMaskMap;
  uniform float uHasMask;
  uniform vec2 uScreenResolution;
  uniform vec2 uMaskResolution;
  varying vec2 vUv;

  vec2 getCoverUv(vec2 uv, vec2 screenRes, vec2 imageRes) {
    float screenAspect = screenRes.x / max(screenRes.y, 1.0);
    float imageAspect = imageRes.x / max(imageRes.y, 1.0);
    vec2 ratio = vec2(
      min(screenAspect / imageAspect, 1.0),
      min(imageAspect / screenAspect, 1.0)
    );
    return vec2(
      uv.x * ratio.x + (1.0 - ratio.x) * 0.5,
      uv.y * ratio.y + (1.0 - ratio.y) * 0.5
    );
  }

  void main() {
    vec4 skyCol = texture2D(uSkyTex, vUv);
    if (uHasMask > 0.5) {
      vec2 maskUv = clamp(getCoverUv(vUv, uScreenResolution, uMaskResolution), 0.001, 0.999);
      float maskVal = texture2D(uMaskMap, maskUv).r;
      // Strict sky cutoff so shooting stars & fireworks never bleed through roofs/foliage/characters
      float skyVisibility = 1.0 - smoothstep(0.18, 0.30, maskVal);
      skyCol *= skyVisibility;
    }
    gl_FragColor = skyCol;
  }
`;

const POINTS_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  attribute float aRotation;
  attribute float aFlip;
  varying float vAlpha;
  varying vec3 vColor;
  varying float vRotation;
  varying float vFlip;

  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    vRotation = aRotation;
    vFlip = aFlip;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const POINTS_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform sampler2D uSprite;
  uniform float uUseTint;
  varying float vAlpha;
  varying vec3 vColor;
  varying float vRotation;
  varying float vFlip;

  void main() {
    vec2 centered = gl_PointCoord - vec2(0.5);
    float c = cos(vRotation);
    float s = sin(vRotation);
    vec2 rotated = vec2(
      centered.x * c - centered.y * s,
      centered.x * s + centered.y * c
    );

    // 3D tumble compression along local X axis
    float flipScale = max(abs(cos(vFlip)), 0.24);
    rotated.x /= flipScale;
    rotated += vec2(0.5);

    if (rotated.x < 0.0 || rotated.x > 1.0 || rotated.y < 0.0 || rotated.y > 1.0) {
      discard;
    }

    vec4 tex = texture2D(uSprite, rotated);
    if (tex.a < 0.01) discard;

    vec3 finalRgb = uUseTint > 0.5 ? (tex.rgb * vColor) : mix(tex.rgb, tex.rgb * vColor, 0.35);
    gl_FragColor = vec4(finalRgb, tex.a * vAlpha);
  }
`;

const TRAIL_VERTEX_SHADER = /* glsl */ `
  attribute float aAlpha;
  attribute vec3 aColor;
  varying float vAlpha;
  varying vec3 vColor;
  varying vec2 vUv;
  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const TRAIL_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  varying float vAlpha;
  varying vec3 vColor;
  varying vec2 vUv;
  void main() {
    // Head at vUv.x = 1.0 is bright white-hot, tail at 0.0 fades smoothly
    float tail = pow(clamp(vUv.x, 0.0, 1.0), 2.4);
    float edge = 1.0 - abs(vUv.y - 0.5) * 2.0;
    float alpha = tail * pow(max(edge, 0.0), 1.4) * vAlpha;
    vec3 col = mix(vColor, vec3(1.0, 0.98, 0.92), pow(tail, 2.0) * 0.78);
    gl_FragColor = vec4(col, alpha);
  }
`;

function createSpriteTexture(kind: AtmosphereParticleKind | "glow" | "star"): CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  if (kind === "glow" || kind === "firefly" || kind === "spark") {
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.28, "rgba(255,255,255,0.85)");
    g.addColorStop(0.65, "rgba(255,255,255,0.22)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c, c, c, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "star") {
    const g = ctx.createRadialGradient(c, c, 0, c, c, c * 0.7);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.4, "rgba(255,255,255,0.4)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c, c, c * 0.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.beginPath();
    ctx.ellipse(c, c, c * 0.85, 1.8, 0, 0, Math.PI * 2);
    ctx.ellipse(c, c, 1.8, c * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "sakura" || kind === "apricot") {
    ctx.save();
    ctx.translate(c, c);
    const g = ctx.createLinearGradient(0, -20, 0, 18);
    if (kind === "sakura") {
      g.addColorStop(0, "#fff5f8");
      g.addColorStop(0.45, "#fbcfe8");
      g.addColorStop(1, "#f472b6");
    } else {
      g.addColorStop(0, "#fef9c3");
      g.addColorStop(0.5, "#fde047");
      g.addColorStop(1, "#eab308");
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 17);
    ctx.bezierCurveTo(-15, 12, -17, -6, -11, -16);
    if (kind === "sakura") {
      ctx.lineTo(-4, -18);
      ctx.quadraticCurveTo(0, -12, 4, -18);
    } else {
      ctx.quadraticCurveTo(0, -20, 11, -16);
    }
    ctx.lineTo(11, -16);
    ctx.bezierCurveTo(17, -6, 15, 12, 0, 17);
    ctx.closePath();
    ctx.fill();

    // Subtle petal vein & soft rim shading for depth
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(0, -11);
    ctx.stroke();
    ctx.restore();
  } else if (kind === "maple") {
    ctx.save();
    ctx.translate(c, c);
    const g = ctx.createLinearGradient(0, -24, 0, 22);
    g.addColorStop(0, "#fb923c");
    g.addColorStop(0.6, "#ea580c");
    g.addColorStop(1, "#9a3412");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(5, -10);
    ctx.lineTo(21, -14);
    ctx.lineTo(11, -1);
    ctx.lineTo(23, 8);
    ctx.lineTo(7, 9);
    ctx.lineTo(2, 23);
    ctx.lineTo(0, 12);
    ctx.lineTo(-2, 23);
    ctx.lineTo(-7, 9);
    ctx.lineTo(-23, 8);
    ctx.lineTo(-11, -1);
    ctx.lineTo(-21, -14);
    ctx.lineTo(-5, -10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (kind === "snow") {
    ctx.save();
    ctx.translate(c, c);
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -21);
      ctx.moveTo(0, -10);
      ctx.lineTo(-6, -15);
      ctx.moveTo(0, -10);
      ctx.lineTo(6, -15);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } else if (kind === "heart") {
    ctx.save();
    ctx.translate(c, c + 2);
    const g = ctx.createLinearGradient(0, -16, 0, 14);
    g.addColorStop(0, "#fda4af");
    g.addColorStop(1, "#e11d48");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.bezierCurveTo(-20, 2, -22, -16, -9, -16);
    ctx.bezierCurveTo(-2, -16, 0, -9, 0, -7);
    ctx.bezierCurveTo(0, -9, 2, -16, 9, -16);
    ctx.bezierCurveTo(22, -16, 20, 2, 0, 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (kind === "lantern" || kind === "lotus") {
    const g = ctx.createRadialGradient(c, c, 2, c, c, c);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.75)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c, c, c, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.96)";
    ctx.beginPath();
    ctx.roundRect(c - 8, c - 11, 16, 22, 6);
    ctx.fill();
  } else if (kind === "cyber") {
    ctx.save();
    ctx.translate(c, c);
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-12, -12, 24, 24);
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }

  const tex = new CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

interface FloatingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  rot: number;
  rotSpeed: number;
  flip: number;
  flipSpeed: number;
  color: Color;
}

interface TrailStreak {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  width: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  color: Color;
}

/**
 * Reusable Three.js atmospheric FX engine supporting 2 separate depth layers:
 * - "backdrop": Sky & Midground FX (stars, shooting stars, ribbon fireworks + flashes, light rays)
 *   rendered behind the contrast shade and masked against foreground roofs/characters.
 * - "foreground": Near-camera particles (3D tumbling petals/leaves/snow with NormalBlending, bokeh).
 */
export class ThreeAtmosphereEngine {
  private renderer: WebGLRenderer | null = null;
  private layerMode: AtmosphereLayerMode;
  private skyScene: Scene;
  private midScene: Scene;
  private fgScene: Scene;
  private camera: OrthographicCamera;

  private skyTarget: WebGLRenderTarget | null = null;
  private skyCompositeMesh: Mesh | null = null;
  private skyCompositeMaterial: ShaderMaterial | null = null;
  private maskLoader: TextureLoader | null = null;
  private maskTexture: Texture | null = null;
  private maskLoadToken = 0;

  private raysMesh: Mesh | null = null;
  private raysMaterial: ShaderMaterial | null = null;

  private starPoints: Points | null = null;
  private starMaterial: ShaderMaterial | null = null;
  private starData: FloatingParticle[] = [];

  private flashPoints: Points | null = null;
  private flashMaterial: ShaderMaterial | null = null;
  private flashData: FloatingParticle[] = [];

  private trailMesh: Mesh | null = null;
  private trailMaterial: ShaderMaterial | null = null;
  private shootingStars: TrailStreak[] = [];
  private fireworkTrails: TrailStreak[] = [];
  private shootingStarCooldown = 1.0;
  private fireworkCooldown = 0.6;

  private bokehPoints: Points | null = null;
  private bokehMaterial: ShaderMaterial | null = null;
  private bokehData: FloatingParticle[] = [];

  private mainPoints: Points | null = null;
  private mainMaterial: ShaderMaterial | null = null;
  private mainData: FloatingParticle[] = [];

  private spriteCache = new Map<string, Texture>();
  private preset: ThemeAtmospherePreset = THEME_ATMOSPHERE_PRESETS["tet"];
  private isMobile = false;
  private isDisposed = false;
  private animId: number | null = null;
  private lastTime = performance.now();
  private elapsed = 0;

  private targetMouse = new Vector2(0, 0);
  private currentMouse = new Vector2(0, 0);
  private width = window.innerWidth;
  private height = window.innerHeight;
  private dpr = 1;

  constructor(
    canvas: HTMLCanvasElement,
    layerMode: AtmosphereLayerMode,
    onUnavailable?: () => void
  ) {
    this.layerMode = layerMode;
    this.skyScene = new Scene();
    this.midScene = new Scene();
    this.fgScene = new Scene();
    this.camera = new OrthographicCamera(0, this.width, this.height, 0, -10, 10);

    try {
      this.renderer = new WebGLRenderer({
        canvas,
        alpha: true,
        antialias: false,
        powerPreference: "high-performance",
        stencil: false,
        depth: false,
      });
      this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.renderer.setPixelRatio(this.dpr);
      this.renderer.setSize(this.width, this.height, false);
      this.renderer.autoClear = false;
    } catch {
      this.renderer = null;
      onUnavailable?.();
    }

    if (this.layerMode === "backdrop") {
      this.maskLoader = new TextureLoader();
      const rtW = Math.max(1, Math.floor(this.width * this.dpr));
      const rtH = Math.max(1, Math.floor(this.height * this.dpr));
      this.skyTarget = new WebGLRenderTarget(rtW, rtH, {
        minFilter: LinearFilter,
        magFilter: LinearFilter,
        depthBuffer: false,
        stencilBuffer: false,
      });

      const fallbackMask = new Texture();
      const screenRes = new Vector2(rtW, rtH);
      const maskRes = new Vector2(1600, 900);

      this.raysMaterial = new ShaderMaterial({
        vertexShader: RAYS_VERTEX_SHADER,
        fragmentShader: RAYS_FRAGMENT_SHADER,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uRayColor: { value: new Color(this.preset.rayColor) },
          uRayOpacity: { value: this.preset.rayOpacity },
          uMouse: { value: new Vector2(0, 0) },
          uMaskMap: { value: fallbackMask },
          uHasMask: { value: 0.0 },
          uScreenResolution: { value: screenRes },
          uMaskResolution: { value: maskRes },
        },
      });
      this.raysMesh = new Mesh(new PlaneGeometry(2, 2), this.raysMaterial);
      this.raysMesh.frustumCulled = false;
      this.midScene.add(this.raysMesh);

      this.skyCompositeMaterial = new ShaderMaterial({
        vertexShader: RAYS_VERTEX_SHADER,
        fragmentShader: SKY_COMPOSITE_FRAGMENT,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: {
          uSkyTex: { value: this.skyTarget.texture },
          uMaskMap: { value: fallbackMask },
          uHasMask: { value: 0.0 },
          uScreenResolution: { value: screenRes },
          uMaskResolution: { value: maskRes },
        },
      });
      this.skyCompositeMesh = new Mesh(new PlaneGeometry(2, 2), this.skyCompositeMaterial);
      this.skyCompositeMesh.frustumCulled = false;
      this.midScene.add(this.skyCompositeMesh);

      this.starMaterial = this.createPointsMaterial(this.getSprite("star"), true, true);
      this.starPoints = new Points(new BufferGeometry(), this.starMaterial);
      this.starPoints.frustumCulled = false;
      this.skyScene.add(this.starPoints);

      this.flashMaterial = this.createPointsMaterial(this.getSprite("glow"), true, true);
      this.flashPoints = new Points(new BufferGeometry(), this.flashMaterial);
      this.flashPoints.frustumCulled = false;
      this.skyScene.add(this.flashPoints);

      this.trailMaterial = new ShaderMaterial({
        vertexShader: TRAIL_VERTEX_SHADER,
        fragmentShader: TRAIL_FRAGMENT_SHADER,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: AdditiveBlending,
      });
      this.trailMesh = new Mesh(new BufferGeometry(), this.trailMaterial);
      this.trailMesh.frustumCulled = false;
      this.skyScene.add(this.trailMesh);
    } else {
      this.bokehMaterial = this.createPointsMaterial(this.getSprite("glow"), true, true);
      this.bokehPoints = new Points(new BufferGeometry(), this.bokehMaterial);
      this.bokehPoints.frustumCulled = false;
      this.fgScene.add(this.bokehPoints);

      const isPhysical = PHYSICAL_PARTICLE_KINDS.has(this.preset.particleKind);
      this.mainMaterial = this.createPointsMaterial(
        this.getSprite(this.preset.particleKind),
        !isPhysical,
        !isPhysical
      );
      this.mainPoints = new Points(new BufferGeometry(), this.mainMaterial);
      this.mainPoints.frustumCulled = false;
      this.fgScene.add(this.mainPoints);
    }

    window.addEventListener("resize", this.handleResize);
    document.addEventListener("visibilitychange", this.handleVisibility);

    if (this.renderer) {
      this.rebuildParticles();
      this.startLoop();
    }
  }

  private getSprite(kind: AtmosphereParticleKind | "glow" | "star"): Texture {
    const cached = this.spriteCache.get(kind);
    if (cached) return cached;
    const tex = createSpriteTexture(kind);
    this.spriteCache.set(kind, tex);
    return tex;
  }

  private createPointsMaterial(
    sprite: Texture,
    additive: boolean,
    useTint: boolean
  ): ShaderMaterial {
    return new ShaderMaterial({
      vertexShader: POINTS_VERTEX_SHADER,
      fragmentShader: POINTS_FRAGMENT_SHADER,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: additive ? AdditiveBlending : NormalBlending,
      uniforms: {
        uSprite: { value: sprite },
        uUseTint: { value: useTint ? 1.0 : 0.0 },
      },
    });
  }

  public setMobile(isMobile: boolean): void {
    if (this.isMobile !== isMobile) {
      this.isMobile = isMobile;
      this.rebuildParticles();
    }
  }

  public setPointer(nx: number, ny: number): void {
    this.targetMouse.set(nx, ny);
  }

  public setTheme(theme: FestivalThemeType): void {
    this.preset = THEME_ATMOSPHERE_PRESETS[theme] || THEME_ATMOSPHERE_PRESETS["tet"];
    if (this.raysMaterial) {
      this.raysMaterial.uniforms.uRayColor.value.set(this.preset.rayColor);
      this.raysMaterial.uniforms.uRayOpacity.value = this.preset.rayOpacity;
    }
    if (this.mainMaterial) {
      const isPhysical = PHYSICAL_PARTICLE_KINDS.has(this.preset.particleKind);
      this.mainMaterial.uniforms.uSprite.value = this.getSprite(this.preset.particleKind);
      this.mainMaterial.uniforms.uUseTint.value = isPhysical ? 0.0 : 1.0;
      this.mainMaterial.blending = isPhysical ? NormalBlending : AdditiveBlending;
      this.mainMaterial.needsUpdate = true;
    }
    this.shootingStars = [];
    this.fireworkTrails = [];
    this.flashData = [];
    this.rebuildParticles();
  }

  public setMaskUrl(maskUrl: string | null): void {
    if (this.layerMode !== "backdrop" || !this.maskLoader) return;
    const token = ++this.maskLoadToken;
    if (!maskUrl) {
      if (this.raysMaterial) this.raysMaterial.uniforms.uHasMask.value = 0.0;
      if (this.skyCompositeMaterial) this.skyCompositeMaterial.uniforms.uHasMask.value = 0.0;
      this.maskTexture?.dispose();
      this.maskTexture = null;
      return;
    }

    this.maskLoader.load(
      maskUrl,
      (tex) => {
        if (this.isDisposed || token !== this.maskLoadToken) {
          tex.dispose();
          return;
        }
        tex.wrapS = ClampToEdgeWrapping;
        tex.wrapT = ClampToEdgeWrapping;
        tex.minFilter = LinearFilter;
        tex.magFilter = LinearFilter;
        tex.colorSpace = NoColorSpace;
        tex.needsUpdate = true;

        const prev = this.maskTexture;
        this.maskTexture = tex;

        const img = tex.image as { width?: number; height?: number } | undefined;
        if (img?.width && img?.height) {
          this.raysMaterial?.uniforms.uMaskResolution.value.set(img.width, img.height);
          this.skyCompositeMaterial?.uniforms.uMaskResolution.value.set(img.width, img.height);
        }

        if (this.raysMaterial) {
          this.raysMaterial.uniforms.uMaskMap.value = tex;
          this.raysMaterial.uniforms.uHasMask.value = 1.0;
        }
        if (this.skyCompositeMaterial) {
          this.skyCompositeMaterial.uniforms.uMaskMap.value = tex;
          this.skyCompositeMaterial.uniforms.uHasMask.value = 1.0;
        }
        prev?.dispose();
      },
      undefined,
      () => {
        if (!this.isDisposed && token === this.maskLoadToken) {
          if (this.raysMaterial) this.raysMaterial.uniforms.uHasMask.value = 0.0;
          if (this.skyCompositeMaterial) this.skyCompositeMaterial.uniforms.uHasMask.value = 0.0;
        }
      }
    );
  }

  private handleResize = (): void => {
    if (!this.renderer || this.isDisposed) return;
    const prevW = Math.max(this.width, 1);
    const prevH = Math.max(this.height, 1);
    const nextW = window.innerWidth;
    const nextH = window.innerHeight;
    const scaleX = nextW / prevW;
    const scaleY = nextH / prevH;

    this.width = nextW;
    this.height = nextH;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height, false);

    if (this.skyTarget) {
      const rtW = Math.max(1, Math.floor(this.width * this.dpr));
      const rtH = Math.max(1, Math.floor(this.height * this.dpr));
      this.skyTarget.setSize(rtW, rtH);
      this.raysMaterial?.uniforms.uScreenResolution.value.set(rtW, rtH);
      this.skyCompositeMaterial?.uniforms.uScreenResolution.value.set(rtW, rtH);
    }

    const scaleParticleList = (list: FloatingParticle[]) => {
      for (const p of list) {
        p.x *= scaleX;
        p.y *= scaleY;
      }
    };
    const scaleTrailList = (list: TrailStreak[]) => {
      for (const s of list) {
        s.x *= scaleX;
        s.y *= scaleY;
        s.prevX *= scaleX;
        s.prevY *= scaleY;
      }
    };

    scaleParticleList(this.starData);
    scaleParticleList(this.bokehData);
    scaleParticleList(this.mainData);
    scaleParticleList(this.flashData);
    scaleTrailList(this.shootingStars);
    scaleTrailList(this.fireworkTrails);

    this.camera.right = this.width;
    this.camera.top = this.height;
    this.camera.updateProjectionMatrix();
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.stopLoop();
    } else if (!this.isDisposed && this.renderer) {
      this.lastTime = performance.now();
      this.startLoop();
    }
  };

  private rebuildParticles(): void {
    const scaleFactor = this.isMobile ? 0.55 : 1.0;
    const c1 = new Color(this.preset.primaryColor);
    const c2 = new Color(this.preset.secondaryColor);

    if (this.layerMode === "backdrop") {
      const starCount = Math.round(this.preset.twinkleStars * scaleFactor);
      this.starData = Array.from({ length: starCount }, (_, i) => ({
        x: Math.random() * this.width,
        y: this.height * (0.35 + Math.random() * 0.65),
        vx: (Math.random() - 0.5) * 2.5,
        vy: (Math.random() - 0.5) * 1.5,
        size: (6 + Math.random() * 10) * this.dpr,
        alpha: 0.35 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        rot: i * 0.4,
        rotSpeed: 0.1,
        flip: 0,
        flipSpeed: 0,
        color: i % 3 === 0 ? c2.clone() : new Color("#ffffff").lerp(c1, 0.35),
      }));
      return;
    }

    const bokehCount = Math.round(this.preset.bokehCount * scaleFactor);
    this.bokehData = Array.from({ length: bokehCount }, (_, i) => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      vx: (Math.random() - 0.5) * 7,
      vy: 2 + Math.random() * 6,
      size: (36 + Math.random() * 56) * this.dpr,
      alpha: 0.14 + Math.random() * 0.14,
      phase: Math.random() * Math.PI * 2,
      rot: 0,
      rotSpeed: 0,
      flip: 0,
      flipSpeed: 0,
      color: i % 2 === 0 ? c1.clone() : c2.clone(),
    }));

    const mainCount = Math.round(this.preset.particleCount * 1.3 * scaleFactor);
    const isPhysical = PHYSICAL_PARTICLE_KINDS.has(this.preset.particleKind);
    const isRising =
      this.preset.particleKind === "lantern" ||
      this.preset.particleKind === "lotus" ||
      this.preset.particleKind === "heart" ||
      this.preset.particleKind === "firefly";

    this.mainData = Array.from({ length: mainCount }, (_, i) => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      vx: (Math.random() - 0.5) * 12,
      vy: isRising ? 10 + Math.random() * 14 : -(12 + Math.random() * 15),
      size: (isPhysical ? 15 + Math.random() * 15 : 16 + Math.random() * 20) * this.dpr,
      alpha: isPhysical ? 0.78 + Math.random() * 0.2 : 0.58 + Math.random() * 0.38,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.8,
      flip: Math.random() * Math.PI * 2,
      flipSpeed: isPhysical ? 0.65 + Math.random() * 0.9 : 0,
      color: i % 2 === 0 ? c1.clone() : c2.clone(),
    }));
  }

  private spawnShootingStar(): void {
    const c1 = new Color(this.preset.primaryColor);
    const c2 = new Color(this.preset.secondaryColor);
    const startX = this.width * (0.18 + Math.random() * 0.72);
    const startY = this.height * (0.68 + Math.random() * 0.28);
    const speed = 260 + Math.random() * 130;
    const angle = -Math.PI * (0.7 + Math.random() * 0.14);
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;

    this.shootingStars.push({
      x: startX,
      y: startY,
      prevX: startX - vx * 0.28,
      prevY: startY - vy * 0.28,
      vx,
      vy,
      width: 3.4,
      life: 0,
      maxLife: 1.15 + Math.random() * 0.5,
      gravity: 0,
      drag: 1.0,
      color: Math.random() > 0.4 ? c1 : c2,
    });
  }

  private spawnFirework(): void {
    const cx = this.width * (0.2 + Math.random() * 0.6);
    const cy = this.height * (0.62 + Math.random() * 0.26);
    const c1 = new Color(this.preset.primaryColor);
    const c2 = new Color(this.preset.secondaryColor);
    const burstColor = Math.random() > 0.45 ? c1 : c2;
    const count = this.isMobile ? 44 : 72;

    // Sky flash glow at burst center
    this.flashData.push({
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      size: (180 + Math.random() * 70) * this.dpr,
      alpha: 0.75,
      phase: 0,
      rot: 0,
      rotSpeed: 0,
      flip: 0,
      flipSpeed: 0,
      color: burstColor.clone().lerp(new Color("#ffffff"), 0.35),
    });

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.12;
      const spd = 75 + Math.random() * 115;
      this.fireworkTrails.push({
        x: cx,
        y: cy,
        prevX: cx,
        prevY: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        width: 2.6 + Math.random() * 1.2,
        life: 0,
        maxLife: 2.0 + Math.random() * 0.8,
        gravity: 26,
        drag: 0.975,
        color: burstColor.clone().lerp(new Color("#ffffff"), Math.random() * 0.3),
      });
    }
  }

  private syncPointsGeometry(
    points: Points | null,
    items: FloatingParticle[],
    time: number,
    twinkle: boolean
  ): void {
    if (!points) return;
    const n = items.length;
    const pos = new Float32Array(n * 3);
    const sizes = new Float32Array(n);
    const alphas = new Float32Array(n);
    const colors = new Float32Array(n * 3);
    const rots = new Float32Array(n);
    const flips = new Float32Array(n);

    for (let i = 0; i < n; i++) {
      const p = items[i];
      pos[i * 3] = p.x;
      pos[i * 3 + 1] = p.y;
      pos[i * 3 + 2] = 0;
      sizes[i] = p.size;
      alphas[i] = twinkle
        ? p.alpha * (0.35 + 0.65 * Math.abs(Math.sin(time * 1.8 + p.phase)))
        : p.alpha;
      colors[i * 3] = p.color.r;
      colors[i * 3 + 1] = p.color.g;
      colors[i * 3 + 2] = p.color.b;
      rots[i] = p.rot;
      flips[i] = p.flip;
    }

    const geo = points.geometry;
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    geo.setAttribute("aSize", new BufferAttribute(sizes, 1));
    geo.setAttribute("aAlpha", new BufferAttribute(alphas, 1));
    geo.setAttribute("aColor", new BufferAttribute(colors, 3));
    geo.setAttribute("aRotation", new BufferAttribute(rots, 1));
    geo.setAttribute("aFlip", new BufferAttribute(flips, 1));
    geo.computeBoundingSphere();
  }

  private syncTrailGeometry(): void {
    if (!this.trailMesh) return;
    const allTrails = [...this.shootingStars, ...this.fireworkTrails];
    const n = allTrails.length;
    if (n === 0) {
      this.trailMesh.geometry.setAttribute("position", new BufferAttribute(new Float32Array(0), 3));
      this.trailMesh.geometry.setIndex(null);
      return;
    }

    const pos = new Float32Array(n * 4 * 3);
    const uvs = new Float32Array(n * 4 * 2);
    const alphas = new Float32Array(n * 4);
    const colors = new Float32Array(n * 4 * 3);
    const indices: number[] = [];

    for (let i = 0; i < n; i++) {
      const s = allTrails[i];
      const dx = s.x - s.prevX;
      const dy = s.y - s.prevY;
      const len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * s.width;
      const ny = (dx / len) * s.width;

      const lifeRatio = s.life / s.maxLife;
      const alpha = s.gravity > 0 ? Math.max(0, 1.0 - lifeRatio * lifeRatio) : Math.sin(lifeRatio * Math.PI);

      const vBase = i * 4;
      pos.set([s.prevX + nx, s.prevY + ny, 0], vBase * 3);
      pos.set([s.prevX - nx, s.prevY - ny, 0], (vBase + 1) * 3);
      pos.set([s.x - nx, s.y - ny, 0], (vBase + 2) * 3);
      pos.set([s.x + nx, s.y + ny, 0], (vBase + 3) * 3);

      uvs.set([0, 0, 0, 1, 1, 1, 1, 0], vBase * 2);
      for (let k = 0; k < 4; k++) {
        alphas[vBase + k] = alpha;
        colors[(vBase + k) * 3] = s.color.r;
        colors[(vBase + k) * 3 + 1] = s.color.g;
        colors[(vBase + k) * 3 + 2] = s.color.b;
      }

      indices.push(vBase, vBase + 1, vBase + 2, vBase, vBase + 2, vBase + 3);
    }

    const geo = this.trailMesh.geometry;
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    geo.setAttribute("uv", new BufferAttribute(uvs, 2));
    geo.setAttribute("aAlpha", new BufferAttribute(alphas, 1));
    geo.setAttribute("aColor", new BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
  }

  private updateBackdrop(dt: number): void {
    for (const s of this.starData) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.rotSpeed * dt;
      if (s.x < -20) s.x = this.width + 20;
      if (s.x > this.width + 20) s.x = -20;
    }

    if (this.preset.shootingStars && this.preset.shootingStarRate > 0) {
      this.shootingStarCooldown -= dt;
      if (this.shootingStarCooldown <= 0) {
        this.spawnShootingStar();
        this.shootingStarCooldown = (1.6 / this.preset.shootingStarRate) * (0.6 + Math.random() * 0.8);
      }
    }
    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const s = this.shootingStars[i];
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.prevX = s.x - s.vx * 0.28;
      s.prevY = s.y - s.vy * 0.28;
      if (s.life >= s.maxLife) this.shootingStars.splice(i, 1);
    }

    if (this.preset.fireworks) {
      this.fireworkCooldown -= dt;
      if (this.fireworkCooldown <= 0) {
        this.spawnFirework();
        this.fireworkCooldown = 1.3 + Math.random() * 1.2;
      }
    }
    for (let i = this.fireworkTrails.length - 1; i >= 0; i--) {
      const f = this.fireworkTrails[i];
      f.life += dt;
      // Trail tail follows slightly behind head for crisp streak
      f.prevX += (f.x - f.prevX) * Math.min(1, dt * 8);
      f.prevY += (f.y - f.prevY) * Math.min(1, dt * 8);
      f.vx *= Math.pow(f.drag, dt * 60);
      f.vy = f.vy * Math.pow(f.drag, dt * 60) - f.gravity * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.life >= f.maxLife) this.fireworkTrails.splice(i, 1);
    }

    for (let i = this.flashData.length - 1; i >= 0; i--) {
      const fl = this.flashData[i];
      fl.alpha -= dt * 0.75;
      if (fl.alpha <= 0) this.flashData.splice(i, 1);
    }
  }

  private updateForeground(dt: number): void {
    const t = this.elapsed;

    for (const b of this.bokehData) {
      b.x += (b.vx + Math.sin(t * 0.4 + b.phase) * 5) * dt;
      b.y += b.vy * dt;
      if (b.y > this.height + 60) {
        b.y = -60;
        b.x = Math.random() * this.width;
      }
      if (b.x < -60) b.x = this.width + 60;
      if (b.x > this.width + 60) b.x = -60;
    }

    const wind = Math.sin(t * 0.35) * 9;
    for (const p of this.mainData) {
      p.x += (p.vx + wind + Math.sin(t * 0.8 + p.phase) * 10) * dt;
      p.y += p.vy * dt;
      p.rot += p.rotSpeed * dt;
      p.flip += p.flipSpeed * dt;

      if (p.vy < 0 && p.y < -40) {
        p.y = this.height + 40;
        p.x = Math.random() * this.width;
      } else if (p.vy > 0 && p.y > this.height + 40) {
        p.y = -40;
        p.x = Math.random() * this.width;
      }
      if (p.x < -40) p.x = this.width + 40;
      if (p.x > this.width + 40) p.x = -40;
    }
  }

  private startLoop(): void {
    if (this.animId !== null || !this.renderer || this.isDisposed) return;
    const tick = (now: number) => {
      if (this.isDisposed || !this.renderer) return;
      this.animId = requestAnimationFrame(tick);

      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      this.elapsed += dt;

      this.currentMouse.lerp(this.targetMouse, 0.05);

      if (this.layerMode === "backdrop") {
        if (this.raysMaterial) {
          this.raysMaterial.uniforms.uTime.value = this.elapsed;
          this.raysMaterial.uniforms.uMouse.value.copy(this.currentMouse);
        }
        this.updateBackdrop(dt);
        this.syncPointsGeometry(this.starPoints, this.starData, this.elapsed, true);
        this.syncPointsGeometry(this.flashPoints, this.flashData, this.elapsed, false);
        this.syncTrailGeometry();

        this.renderer.setRenderTarget(this.skyTarget);
        this.renderer.clear();
        this.renderer.render(this.skyScene, this.camera);

        this.renderer.setRenderTarget(null);
        this.renderer.clear();
        this.renderer.render(this.midScene, this.camera);
      } else {
        this.updateForeground(dt);
        this.syncPointsGeometry(this.bokehPoints, this.bokehData, this.elapsed, true);
        this.syncPointsGeometry(this.mainPoints, this.mainData, this.elapsed, false);

        this.renderer.clear();
        this.renderer.render(this.fgScene, this.camera);
      }
    };
    this.animId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.animId !== null) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
  }

  public dispose(): void {
    this.isDisposed = true;
    this.stopLoop();
    window.removeEventListener("resize", this.handleResize);
    document.removeEventListener("visibilitychange", this.handleVisibility);

    this.raysMesh?.geometry.dispose();
    this.raysMaterial?.dispose();
    this.skyCompositeMesh?.geometry.dispose();
    this.skyCompositeMaterial?.dispose();
    this.skyTarget?.dispose();
    this.maskTexture?.dispose();
    this.starPoints?.geometry.dispose();
    this.starMaterial?.dispose();
    this.flashPoints?.geometry.dispose();
    this.flashMaterial?.dispose();
    this.trailMesh?.geometry.dispose();
    this.trailMaterial?.dispose();
    this.bokehPoints?.geometry.dispose();
    this.bokehMaterial?.dispose();
    this.mainPoints?.geometry.dispose();
    this.mainMaterial?.dispose();

    this.spriteCache.forEach((tex) => tex.dispose());
    this.spriteCache.clear();

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
  }
}
