import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
} from 'react';

// =============================================================================
// LIQUID GLASS REFRACTION (adapted from 21st.dev glass-refract.txt)
// A Snell's-law squircle-dome displacement map bends whatever sits behind the
// element through an SVG filter used as `backdrop-filter`.
// Supports rounded boxes AND sharp-point geometric polygon shapes (triangles,
// delta, razor crystal shard, diamond, hex prism, 4-point star, octagon).
//
// Chromium Polygon Refraction Architecture:
//   - NEVER puts `clip-path` or `filter` on an ancestor of `backdrop-filter`
//     (which would create a CSS Backdrop Root and block sampling the background!).
//   - Keeps displacement map alpha = 255 everywhere (neutral 128,128 outside)
//     so browser PNG premultiplication NEVER turns alpha=0 into R=0,G=0 max shift!
//   - Masks refraction, chromatic dispersion, frost, saturation & brightness
//     STRICTLY inside the exact polygon SDF via a dedicated anti-aliased `maskUrl`
//     + `<feComposite>` merge with untouched `SourceGraphic` outside.
// =============================================================================

function joinClasses(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export type LiquidGlassMode = 'pending' | 'simple' | 'opaque';

export type LiquidGlassShape =
  | 'rounded'
  | 'triangle'
  | 'inverted_triangle'
  | 'shard_triangle'
  | 'diamond'
  | 'prism_hex'
  | 'star_4'
  | 'octagon';

export type LiquidGlassProps = HTMLAttributes<HTMLDivElement> & {
  contentClassName?: string;
  /** Geometric lens silhouette. Default 'rounded'. */
  shape?: LiquidGlassShape;
  /** Corner radius in px (0 = razor-sharp points on polygon shapes). Default 999 (pill). */
  radius?: number;
  /** Rim band that bends light, in px. */
  bevelDepth?: number;
  /** Displacement strength in px. */
  scale?: number;
  /** Chromatic aberration spread in px. */
  aberration?: number;
  /** Extra blur after refraction, in px. */
  frost?: number;
  /** White body tint 0..1. */
  tint?: number;
  /** Displacement slope gain (default 1.35 matching source). */
  gain?: number;
  /** Specular light direction used for the displacement rim channel. */
  light?: { x: number; y: number };
  /** Extra post-refraction blur in px (default 0.5). */
  postBlur?: number;
  /** Backdrop color saturation multiplier (default 1.85). */
  saturate?: number;
  /** Backdrop brightness multiplier (default 1.02). */
  brightness?: number;
  /** Optional glass rim stroke opacity for polygon shapes (0..1, default 0.48). */
  edgeStrokeOpacity?: number;
  /** Optional callback reporting resolved rendering mode & active filter status. */
  onEngineStatus?: (status: { mode: LiquidGlassMode; refracting: boolean }) => void;
};

type Vec2 = readonly [number, number];

/** Normalized polygon vertices in [0..1] box coordinates (y=0 top, y=1 bottom). */
const POLYGON_VERTICES: Record<Exclude<LiquidGlassShape, 'rounded'>, ReadonlyArray<Vec2>> = {
  // Sharp-point upright equilateral/tall triangle
  triangle: [
    [0.5, 0.02],
    [0.98, 0.98],
    [0.02, 0.98],
  ],
  // Sharp-point inverted delta triangle
  inverted_triangle: [
    [0.02, 0.02],
    [0.98, 0.02],
    [0.5, 0.98],
  ],
  // Razor-sharp asymmetric crystal shard triangle (spear tip!)
  shard_triangle: [
    [0.58, 0.02],
    [0.97, 0.87],
    [0.03, 0.98],
  ],
  // Sharp-point 4-sided diamond / rhombus
  diamond: [
    [0.5, 0.02],
    [0.98, 0.5],
    [0.5, 0.98],
    [0.02, 0.5],
  ],
  // Elongated precision-cut emerald hexagonal prism
  prism_hex: [
    [0.5, 0.02],
    [0.97, 0.25],
    [0.97, 0.75],
    [0.5, 0.98],
    [0.03, 0.75],
    [0.03, 0.25],
  ],
  // Razor-sharp 4-point star / faceted shuriken crystal
  star_4: [
    [0.5, 0.02],
    [0.64, 0.36],
    [0.98, 0.5],
    [0.64, 0.64],
    [0.5, 0.98],
    [0.36, 0.64],
    [0.02, 0.5],
    [0.36, 0.36],
  ],
  // Precision-cut 8-sided jewel octagon
  octagon: [
    [0.3, 0.02],
    [0.7, 0.02],
    [0.98, 0.3],
    [0.98, 0.7],
    [0.7, 0.98],
    [0.3, 0.98],
    [0.02, 0.7],
    [0.02, 0.3],
  ],
};

export function getLiquidGlassClipPath(shape: LiquidGlassShape): string | undefined {
  if (shape === 'rounded') return undefined;
  const pts = POLYGON_VERTICES[shape];
  return `polygon(${pts.map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`).join(', ')})`;
}

export function LiquidGlass({
  children,
  className,
  contentClassName,
  shape = 'rounded',
  radius = 999,
  bevelDepth = 14,
  scale = 48,
  aberration = 4,
  frost = 0.4,
  tint = 0.12,
  gain = 1.35,
  light,
  postBlur = 0.5,
  saturate = 1.85,
  brightness = 1.02,
  edgeStrokeOpacity = 0.52,
  onEngineStatus,
  style,
  ...rest
}: LiquidGlassProps) {
  const reactId = useId().replace(/:/g, '');
  const rootRef = useRef<HTMLDivElement>(null);
  const blobUrlsRef = useRef<string[]>([]);
  const statusCbRef = useRef(onEngineStatus);
  statusCbRef.current = onEngineStatus;

  const [size, setSize] = useState({ w: 0, h: 0 });
  const [filter, setFilter] = useState<{ id: string; svg: string } | null>(null);
  const [mode, setMode] = useState<LiquidGlassMode>('pending');

  const lx = light?.x ?? -0.55;
  const ly = light?.y ?? -0.85;
  const isPolygon = shape !== 'rounded';

  useEffect(() => {
    if (prefersReducedTransparency()) setMode('opaque');
    else if (isSafariLike() || !supportsUrlBackdropFilter()) setMode('simple');
  }, []);

  useEffect(() => {
    statusCbRef.current?.({
      mode,
      refracting: mode === 'pending' && Boolean(filter),
    });
  }, [mode, filter]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || mode !== 'pending') return;
    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const box = entry.borderBoxSize?.[0];
      const width = box?.inlineSize ?? entry.contentRect.width;
      const height = box?.blockSize ?? entry.contentRect.height;
      setSize({
        w: Math.max(1, Math.round(width)),
        h: Math.max(1, Math.round(height)),
      });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode]);

  useEffect(() => {
    if (mode !== 'pending' || size.w <= 1 || size.h <= 1) return;
    let cancelled = false;

    const timer = window.setTimeout(() => {
      (async () => {
        try {
          const { mapUrl, maskUrl } = await generateDisplacementAssets({
            width: size.w,
            height: size.h,
            shape,
            radius:
              shape === 'rounded'
                ? Math.min(radius, size.w / 2, size.h / 2)
                : Math.min(radius, Math.min(size.w, size.h) * 0.22),
            bevelDepth: Math.min(bevelDepth, Math.min(size.w, size.h) / 2),
            gain,
            light: { x: lx, y: ly },
            dpr: Math.min(window.devicePixelRatio || 1, 2),
          });

          const urlsToLoad = maskUrl ? [mapUrl, maskUrl] : [mapUrl];
          await Promise.all(
            urlsToLoad.map(
              (url) =>
                new Promise<void>((resolve) => {
                  const img = new Image();
                  img.onload = img.onerror = () => resolve();
                  img.src = url;
                })
            )
          );

          if (cancelled) {
            for (const u of urlsToLoad) URL.revokeObjectURL(u);
            return;
          }
          for (const old of blobUrlsRef.current) URL.revokeObjectURL(old);
          blobUrlsRef.current = urlsToLoad;

          // Fresh id each rebuild, because browsers cache filter output by id.
          const id = `lg-${reactId}-${shape}-${size.w}x${size.h}-${Date.now().toString(36)}`;
          setFilter({
            id,
            svg: buildFilterSvg({
              id,
              mapUrl,
              maskUrl,
              width: size.w,
              height: size.h,
              scale,
              aberration,
              frost: isPolygon ? frost + postBlur : frost,
              saturate,
              brightness,
            }),
          });
        } catch {
          if (!cancelled) setMode('simple');
        }
      })();
    }, 18);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    mode,
    size.w,
    size.h,
    shape,
    isPolygon,
    radius,
    bevelDepth,
    scale,
    aberration,
    frost,
    postBlur,
    saturate,
    brightness,
    gain,
    lx,
    ly,
    reactId,
  ]);

  useEffect(
    () => () => {
      for (const old of blobUrlsRef.current) URL.revokeObjectURL(old);
      blobUrlsRef.current = [];
    },
    []
  );

  // For polygons, saturation, brightness & post-blur run INSIDE the masked SVG filter
  // so outer pixels outside the polygon stay 100% untouched SourceGraphic (invisible!).
  const backdrop =
    mode === 'opaque'
      ? 'none'
      : mode === 'simple'
        ? 'blur(20px) saturate(1.4)'
        : filter
          ? isPolygon
            ? `url(#${filter.id})`
            : `url(#${filter.id}) blur(${postBlur}px) saturate(${saturate}) brightness(${brightness})`
          : isPolygon
            ? 'none'
            : 'blur(10px) saturate(1.6) brightness(1.04)';

  const polygonPointsSvg = useMemo(() => {
    if (!isPolygon) return null;
    const pts = POLYGON_VERTICES[shape];
    return pts.map(([x, y]) => `${(x * 100).toFixed(2)},${(y * 100).toFixed(2)}`).join(' ');
  }, [isPolygon, shape]);

  return (
    <div
      ref={rootRef}
      data-refract={mode === 'pending' && filter ? 'true' : 'false'}
      data-glass-mode={mode}
      data-glass-shape={shape}
      className={joinClasses(
        'relative overflow-hidden',
        !isPolygon && mode === 'simple' && 'bg-white/70 dark:bg-neutral-900/60',
        !isPolygon && mode === 'opaque' && 'bg-white dark:bg-neutral-900',
        className
      )}
      style={{
        borderRadius: isPolygon ? 0 : radius,
        backgroundColor:
          !isPolygon && mode === 'pending' ? `rgb(255 255 255 / ${tint})` : 'transparent',
        backdropFilter: backdrop,
        WebkitBackdropFilter: backdrop,
        ...style,
      }}
      {...rest}
    >
      {filter ? (
        <span
          key={filter.id}
          aria-hidden="true"
          className="pointer-events-none absolute w-0 h-0 overflow-hidden"
          dangerouslySetInnerHTML={{ __html: filter.svg }}
        />
      ) : null}

      {/* Polygon body tint + crisp faceted bevel rim stroke strictly inside the exact shape */}
      {isPolygon && polygonPointsSvg && (
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full z-20"
        >
          <defs>
            <linearGradient id={`lg-rim-${reactId}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop
                offset="0%"
                stopColor={`rgba(255,255,255,${Math.min(1, edgeStrokeOpacity * 1.5).toFixed(2)})`}
              />
              <stop
                offset="45%"
                stopColor={`rgba(186,230,253,${(edgeStrokeOpacity * 0.65).toFixed(2)})`}
              />
              <stop
                offset="100%"
                stopColor={`rgba(255,255,255,${Math.min(1, edgeStrokeOpacity * 1.1).toFixed(2)})`}
              />
            </linearGradient>
          </defs>
          <polygon
            points={polygonPointsSvg}
            fill={
              mode === 'opaque'
                ? 'rgba(24,24,27,0.92)'
                : mode === 'simple'
                  ? 'rgba(255,255,255,0.22)'
                  : `rgba(255,255,255,${tint.toFixed(3)})`
            }
            stroke={edgeStrokeOpacity > 0.01 ? `url(#lg-rim-${reactId})` : 'none'}
            strokeWidth="1.65"
            strokeLinejoin="miter"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      )}

      {contentClassName ? (
        <div className={contentClassName}>{children}</div>
      ) : (
        children
      )}
    </div>
  );
}

function supportsUrlBackdropFilter() {
  if (typeof CSS === 'undefined' || !CSS.supports) return false;
  return (
    CSS.supports('backdrop-filter', 'url(#x)') ||
    CSS.supports('-webkit-backdrop-filter', 'url(#x)')
  );
}

function prefersReducedTransparency() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
}

function isSafariLike() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR/.test(ua);
}

/* ---------------------------------------------------------------------------
 * Displacement map + Polygon alpha mask
 * R = horizontal bend, G = vertical bend, B = rim specular, A = 255 ALWAYS!
 * Keeping A = 255 everywhere prevents browser PNG premultiplication from
 * zeroing neutral grey (128,128) into (0,0) maximum displacement outside!
 * ------------------------------------------------------------------------- */

type DisplacementOptions = {
  width: number;
  height: number;
  shape: LiquidGlassShape;
  radius: number;
  bevelDepth: number;
  gain?: number;
  light?: { x: number; y: number };
  dpr?: number;
};

/** Signed distance to a rounded box centred at the origin. <0 inside. */
function sdRoundedBox(
  px: number,
  py: number,
  halfW: number,
  halfH: number,
  r: number
) {
  const qx = Math.abs(px) - halfW + r;
  const qy = Math.abs(py) - halfH + r;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return inside + outside - r;
}

/** Exact signed distance to an arbitrary 2D polygon (supports convex & concave stars!). */
function sdPolygon(
  px: number,
  py: number,
  vertsX: Float64Array,
  vertsY: Float64Array,
  n: number,
  cornerR: number
): number {
  let dSq = Infinity;
  let s = 1;
  for (let i = 0, j = n - 1; i < n; j = i, i++) {
    const xi = vertsX[i];
    const yi = vertsY[i];
    const xj = vertsX[j];
    const yj = vertsY[j];
    const ex = xj - xi;
    const ey = yj - yi;
    const wx = px - xi;
    const wy = py - yi;
    const denom = ex * ex + ey * ey || 1;
    const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / denom));
    const bx = wx - ex * t;
    const by = wy - ey * t;
    const distSq = bx * bx + by * by;
    if (distSq < dSq) dSq = distSq;

    const c1 = py >= yi;
    const c2 = py < yj;
    const c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) {
      s = -s;
    }
  }
  return s * Math.sqrt(dSq) - cornerR;
}

/** Squircle-dome slope -> Snell's-law bend. `x` = 0 at the rim, 1 at centre. */
function bendFromDepth(x: number) {
  const u = 1 - Math.min(1, Math.max(0, x));
  const denom = (1 - u ** 4) ** 0.75;
  if (denom < 1e-6) return 0;
  const thetaI = Math.atan(Math.min(u ** 3 / denom, 8));
  const sinT = Math.sin(thetaI) / 1.5;
  if (sinT >= 1) return Math.sin(thetaI);
  return Math.sin(thetaI - Math.asin(sinT));
}

/** phi(d) = integral of bend along the distance from the rim. */
function buildPhiTable(bevelPx: number) {
  const n = Math.max(1, Math.ceil(bevelPx));
  const phi = new Float32Array(n + 1);
  for (let d = 1; d <= n; d++) phi[d] = phi[d - 1] + bendFromDepth(d / n);
  return phi;
}

function samplePhi(phi: Float32Array, depth: number) {
  const max = phi.length - 1;
  if (depth <= 0) return phi[0];
  if (depth >= max) return phi[max];
  const i = Math.floor(depth);
  const f = depth - i;
  return phi[i] * (1 - f) + phi[i + 1] * f;
}

function computeDisplacementAndMask(opts: DisplacementOptions) {
  const dpr = opts.dpr ?? 1;
  const gain = opts.gain ?? 1.35;
  const light = opts.light ?? { x: -0.55, y: -0.85 };
  const lightLen = Math.hypot(light.x, light.y) || 1;
  const lx = light.x / lightLen;
  const ly = light.y / lightLen;

  const W = Math.max(1, Math.round(opts.width * dpr));
  const H = Math.max(1, Math.round(opts.height * dpr));
  const halfW = W / 2;
  const halfH = H / 2;
  const r = Math.min(opts.radius * dpr, halfW, halfH);
  const bevel = Math.max(1, opts.bevelDepth * dpr);
  const phi = buildPhiTable(bevel);

  const isPolygon = opts.shape !== 'rounded';
  let vertsX: Float64Array | null = null;
  let vertsY: Float64Array | null = null;
  let vertCount = 0;

  if (isPolygon) {
    const pts = POLYGON_VERTICES[opts.shape as Exclude<LiquidGlassShape, 'rounded'>];
    vertCount = pts.length;
    vertsX = new Float64Array(vertCount);
    vertsY = new Float64Array(vertCount);
    for (let i = 0; i < vertCount; i++) {
      vertsX[i] = (pts[i][0] - 0.5) * W;
      vertsY[i] = (pts[i][1] - 0.5) * H;
    }
  }

  const evalSdf = (px: number, py: number): number => {
    if (vertsX && vertsY) {
      // NEVER inflate the polygon outward past its vertices (which clips into a flat-topped trapezoid
      // and mismatches the crisp SVG rim border!). Exact 0-offset SDF keeps all 3 triangle points razor-sharp.
      return sdPolygon(px, py, vertsX, vertsY, vertCount, 0);
    }
    return sdRoundedBox(px, py, halfW, halfH, r);
  };

  const sdfField = new Float32Array(W * H);
  const field = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const py = y - halfH + 0.5;
    const rowOff = y * W;
    for (let x = 0; x < W; x++) {
      const d = evalSdf(x - halfW + 0.5, py);
      sdfField[rowOff + x] = d;
      field[rowOff + x] = d > 0 ? 0 : samplePhi(phi, Math.min(bevel, -d));
    }
  }

  const mapData = new Uint8ClampedArray(W * H * 4);
  const maskData = isPolygon ? new Uint8ClampedArray(W * H * 4) : null;

  for (let y = 0; y < H; y++) {
    const rowOff = y * W;
    const y0 = Math.max(0, y - 1) * W;
    const y1 = Math.min(H - 1, y + 1) * W;
    const dySpan = Math.min(H - 1, y + 1) - Math.max(0, y - 1) || 1;
    for (let x = 0; x < W; x++) {
      const idx = rowOff + x;
      const i = idx << 2;
      const d = sdfField[idx];

      if (maskData) {
        // Anti-aliased polygon mask (255 strictly inside, smooth 1.5px edge, 0 outside)
        const a = d <= -0.75 ? 255 : d >= 0.75 ? 0 : Math.round(((0.75 - d) / 1.5) * 255);
        maskData[i] = 255;
        maskData[i + 1] = 255;
        maskData[i + 2] = 255;
        maskData[i + 3] = a;
      }

      if (d > 0) {
        // CRITICAL: A = 255 neutral grey (128,128) so PNG premultiplication never turns it into 0!
        mapData[i] = 128;
        mapData[i + 1] = 128;
        mapData[i + 2] = 128;
        mapData[i + 3] = 255;
        continue;
      }

      const x0 = Math.max(0, x - 1);
      const x1 = Math.min(W - 1, x + 1);
      const dxSpan = x1 - x0 || 1;
      const dPhiX = (field[rowOff + x1] - field[rowOff + x0]) / dxSpan;
      const dPhiY = (field[y1 + x] - field[y0 + x]) / dySpan;

      const dx = Math.max(-1, Math.min(1, dPhiX * gain));
      const dy = Math.max(-1, Math.min(1, dPhiY * gain));

      let specular = 0;
      if (d >= -bevel) {
        const gx = sdfField[rowOff + x1] - sdfField[rowOff + x0];
        const gy = sdfField[y1 + x] - sdfField[y0 + x];
        const len = Math.hypot(gx, gy) || 1;
        const dot = (gx / len) * lx + (gy / len) * ly;
        const rim = 1 - Math.min(1, Math.max(0, -d) / bevel);
        specular = (Math.max(0, dot) + Math.max(0, -dot) * 0.35) * rim;
      }

      mapData[i] = Math.round(128 + dx * 127);
      mapData[i + 1] = Math.round(128 + dy * 127);
      mapData[i + 2] = Math.round(specular * 255);
      mapData[i + 3] = 255;
    }
  }

  return { mapData, maskData, width: W, height: H };
}

async function encodePngBlobUrl(data: Uint8ClampedArray, width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2d context unavailable');
  ctx.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png')
  );
  if (!blob) throw new Error('Failed to encode displacement PNG');
  return URL.createObjectURL(blob);
}

/** PNG blob URLs for feImage (WebKit rejects data: URIs inside feImage). */
async function generateDisplacementAssets(opts: DisplacementOptions) {
  const { mapData, maskData, width, height } = computeDisplacementAndMask(opts);
  const mapUrl = await encodePngBlobUrl(mapData, width, height);
  const maskUrl = maskData ? await encodePngBlobUrl(maskData, width, height) : null;
  return { mapUrl, maskUrl };
}

/* ---------------------------------------------------------------------------
 * SVG filter
 * ------------------------------------------------------------------------- */

type FilterOptions = {
  id: string;
  mapUrl: string;
  maskUrl: string | null;
  width: number;
  height: number;
  scale: number;
  aberration: number;
  frost: number;
  saturate: number;
  brightness: number;
};

function buildFilterSvg({
  id,
  mapUrl,
  maskUrl,
  width,
  height,
  scale,
  aberration,
  frost,
  saturate,
  brightness,
}: FilterOptions) {
  const pad = Math.ceil(scale + aberration + 4);
  const px = (pad / Math.max(1, width)) * 100;
  const py = (pad / Math.max(1, height)) * 100;
  const region = `x="-${px.toFixed(3)}%" y="-${py.toFixed(3)}%" width="${(100 + 2 * px).toFixed(3)}%" height="${(100 + 2 * py).toFixed(3)}%"`;

  const map = `<feImage href="${mapUrl}" xlink:href="${mapUrl}" x="0" y="0" width="${width}" height="${height}" result="map" preserveAspectRatio="none"/>`;
  const displace = (s: number, result: string) =>
    `<feDisplacementMap in="SourceGraphic" in2="map" scale="${s}" xChannelSelector="R" yChannelSelector="G" result="${result}"/>`;

  const body =
    aberration <= 0
      ? `${displace(scale, 'rgb')}`
      : `${displace(scale + aberration, 'dispR')}
  <feColorMatrix in="dispR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="red"/>
  ${displace(scale, 'dispG')}
  <feColorMatrix in="dispG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="green"/>
  ${displace(Math.max(0, scale - aberration), 'dispB')}
  <feColorMatrix in="dispB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="blue"/>
  <feBlend in="red" in2="green" mode="screen" result="rg"/>
  <feBlend in="rg" in2="blue" mode="screen" result="rgb"/>`;

  if (!maskUrl) {
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="0" height="0" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><filter id="${id}" color-interpolation-filters="sRGB" ${region}>
  ${map}
  ${body}
  <feGaussianBlur in="rgb" stdDeviation="${frost}"/>
</filter></svg>`;
  }

  // Polygon mode: run frost, saturation & brightness strictly inside the anti-aliased
  // polygon mask and merge untouched SourceGraphic outside -> ZERO rectangular box bleed
  // AND ZERO Backdrop Root breaking `backdrop-filter`!
  const bStr = brightness.toFixed(3);
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="0" height="0" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><filter id="${id}" color-interpolation-filters="sRGB" ${region}>
  ${map}
  <feImage href="${maskUrl}" xlink:href="${maskUrl}" x="0" y="0" width="${width}" height="${height}" result="mask" preserveAspectRatio="none"/>
  ${body}
  <feGaussianBlur in="rgb" stdDeviation="${frost.toFixed(2)}" result="frosted"/>
  <feColorMatrix in="frosted" type="saturate" values="${saturate.toFixed(3)}" result="satd"/>
  <feComponentTransfer in="satd" result="bright"><feFuncR type="linear" slope="${bStr}"/><feFuncG type="linear" slope="${bStr}"/><feFuncB type="linear" slope="${bStr}"/></feComponentTransfer>
  <feComposite in="bright" in2="mask" operator="in" result="lensIn"/>
  <feComposite in="SourceGraphic" in2="mask" operator="out" result="bgOut"/>
  <feMerge><feMergeNode in="bgOut"/><feMergeNode in="lensIn"/></feMerge>
</filter></svg>`;
}

export default LiquidGlass;
