import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { bodyContours } from './bodyContours';
import './styles.css';
import './premium-ui.css';
import { useChallengeActivity } from './challenge-activity';
import { FLIGHT_WIDTH, FLIGHT_HEIGHT, SHEET_COUNT, scrollProgress, frameAt, sheetTile, closestSharpFrame, nearbySheets, sheetDownloadOrder } from './hero-scroll';

const TrainerDashboard = lazy(() => import('./TrainerDashboard'));
const MemberPortal = lazy(() => import('./MemberPortal'));
const Challenges = lazy(() => import('./Challenges'));
const ChallengesPreview = lazy(() => import('./ChallengesPreview'));

type IconName = 'arrow' | 'play' | 'menu' | 'close' | 'instagram' | 'facebook' | 'check' | 'quote' | 'trophy';

const Icon = ({ name, size = 20 }: { name: IconName; size?: number }) => {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  if (name === 'arrow') return <svg {...common}><path d="M5 12h13M13 6l6 6-6 6" /></svg>;
  if (name === 'play') return <svg {...common} fill="currentColor" stroke="none"><path d="m8 5 11 7-11 7V5Z" /></svg>;
  if (name === 'menu') return <svg {...common}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
  if (name === 'close') return <svg {...common}><path d="m6 6 12 12M18 6 6 18" /></svg>;
  if (name === 'instagram') return <svg {...common}><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><circle cx="12" cy="12" r="4" /><path d="M17.4 6.6h.01" /></svg>;
  if (name === 'facebook') return <svg {...common}><path d="M14 8h3V4h-3c-3.3 0-5 2-5 5v3H6v4h3v4h4v-4h3.2l.8-4H13V9c0-.7.3-1 1-1Z" /></svg>;
  if (name === 'trophy') return <svg {...common}><path d="M8 3h8v6a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4M12 13v5m-4 3h8m-7-3h6v3" /></svg>;
  if (name === 'check') return <svg {...common}><path d="m5 12 4 4L19 6" /></svg>;
  return <svg {...common}><path d="M4 12h4M16 12h4M12 4v4M12 16v4" /><circle cx="12" cy="12" r="6" /></svg>;
};

const NAV_LINKS = [
  ['درباره ما', 'about'],
  ['برنامه‌ها', 'programs'],
  ['چالش‌ها', 'challenges'],
  ['مربیان', 'coaches'],
  ['عضویت', 'membership'],
  ['تماس با ما', 'contact'],
] as const;

const programs = [
  { number: '۰۱', title: 'بدنسازی', detail: 'با برنامه‌ریزی دقیق، اضافه‌بار اصولی و همراهی مربیان حرفه‌ای، بدنی قدرتمند بسازید.', tag: 'عضله‌سازی' },
  { number: '۰۲', title: 'تمرین قدرتی', detail: 'قدرتی واقعی و کاربردی با حرکات ترکیبی، تمرینات ورزشی و ریکاوری هوشمند بسازید.', tag: 'عملکرد' },
  { number: '۰۳', title: 'مربی خصوصی', detail: 'تمرینی اختصاصی متناسب با بدن، هدف و استانداردی که برای خودتان تعیین کرده‌اید.', tag: 'مربی‌گری یک‌به‌یک' },
  { number: '۰۴', title: 'چربی‌سوزی', detail: 'سیستمی پایدار که استمرار را به نقطه قوت و اعتمادبه‌نفس را به عادت شما تبدیل می‌کند.', tag: 'آمادگی جسمانی' },
];

const coaches = [
  { initials: 'AR', name: 'آرش رحیمی', role: 'سرمربی · ۱۲ سال تجربه', focus: 'قدرت و آمادگی جسمانی', image: 'https://images.pexels.com/photos/17210046/pexels-photo-17210046.jpeg?auto=compress&cs=tinysrgb&w=720' },
  { initials: 'SN', name: 'سارا نوری', role: 'مربی عملکرد · ۸ سال تجربه', focus: 'تمرین بانوان و چربی‌سوزی', image: 'https://images.pexels.com/photos/35649991/pexels-photo-35649991.jpeg?auto=compress&cs=tinysrgb&w=720' },
  { initials: 'KM', name: 'کیان مهر', role: 'مربی بدنسازی · ۱۰ سال تجربه', focus: 'عضله‌سازی و آمادگی مسابقات', image: 'https://images.pexels.com/photos/29773579/pexels-photo-29773579.jpeg?auto=compress&cs=tinysrgb&w=720' },
];

const plans = [
  { name: 'پایه', price: '۳۹', note: 'برای شروع قدرتمند', features: ['دسترسی کامل به باشگاه', 'دسترسی به رختکن', 'سالن تمرین آزاد'], featured: false },
  { name: 'حرفه‌ای', price: '۷۹', note: 'برای کسانی که بیشتر می‌خواهند', features: ['همه امکانات پلن پایه', 'سونا و بخش ریکاوری', 'جلسه بررسی ماهانه با مربی', 'یک جلسه مهمان در ماه'], featured: true },
  { name: 'نامحدود', price: '۱۲۹', note: 'برای تحول کامل', features: ['همه امکانات پلن حرفه‌ای', '۴ جلسه مربی خصوصی', 'استراتژی تغذیه', 'رزرو اولویت‌دار کلاس‌ها'], featured: false },
];

const HERO_SHEET_BASE = `${import.meta.env.BASE_URL}assets/flight-scroll/`;
const HEADER_IMAGE_SRC = `${import.meta.env.BASE_URL}assets/gymx-header-final.webp`;
const ASSET = import.meta.env.BASE_URL;

const POSE_GRID_COLS = 5;
const POSE_GRID_ROWS = 4;
const POSE_GRID_TOTAL = POSE_GRID_COLS * POSE_GRID_ROWS;

const poseFigures = [
  { id: 'pullup', label: 'بارفیکس', src: `${ASSET}assets/poses/pullup.webp` },
  { id: 'squat', label: 'اسکوات', src: `${ASSET}assets/poses/squat.webp` },
  { id: 'deadlift', label: 'ددلیفت', src: `${ASSET}assets/poses/deadlift.webp` },
  { id: 'bench', label: 'پرس سینه', src: `${ASSET}assets/poses/bench.webp` },
  { id: 'ohp', label: 'پرس سرشانه', src: `${ASSET}assets/poses/ohp.webp` },
  { id: 'row', label: 'زیربغل هالتر', src: `${ASSET}assets/poses/row.webp` },
  { id: 'curl', label: 'جلوبازو', src: `${ASSET}assets/poses/curl.webp` },
  { id: 'lunge', label: 'لانج', src: `${ASSET}assets/poses/lunge.webp` },
  { id: 'fly', label: 'فلای سینه', src: `${ASSET}assets/poses/fly.webp` },
  { id: 'raise', label: 'نشر جانب', src: `${ASSET}assets/poses/raise.webp` },
  { id: 'triceps', label: 'پشت‌بازو', src: `${ASSET}assets/poses/triceps.webp` },
  { id: 'rdl', label: 'ددلیفت رومانیایی', src: `${ASSET}assets/poses/rdl.webp` },
  { id: 'legraise', label: 'بالا آوردن پا', src: `${ASSET}assets/poses/legraise.webp` },
] as const;

function App({ onChallenges }: { onChallenges: () => void }) {
  const flightCanvasRef = useRef<HTMLCanvasElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const flightHintRef = useRef<HTMLDivElement>(null);
  const perchedRef = useRef<HTMLDivElement>(null);
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [trainerDashboardOpen, setTrainerDashboardOpen] = useState(false);
  const [memberPortalOpen, setMemberPortalOpen] = useState(false);
  const [accessChoiceOpen, setAccessChoiceOpen] = useState(false);
  const [activePoseIndex, setActivePoseIndex] = useState<number | null>(null);
  const [activeSection, setActiveSection] = useState('top');
  const [inquiryNotice,setInquiryNotice]=useState(false);
  const activity = useChallengeActivity();
  const hasChallenges = activity.count > 0;
  const challengeLabel = activity.mode === 'demo' ? 'چالش نمونه' : 'چالش فعال';
  const portalOpen = trainerDashboardOpen || memberPortalOpen;
  const accessRef = useRef<HTMLElement>(null);

  useEffect(() => {
    // Warm pose images only when the manifesto grid approaches the viewport.
    const stage = document.querySelector('.pose-stage');
    if (!stage || !('IntersectionObserver' in window)) return;
    let cancelled = false;
    const warm = () => {
      if (cancelled) return;
      const unique = [...new Set(poseFigures.map((p) => p.src))];
      unique.forEach((src) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
      });
    };
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          warm();
          io.disconnect();
        }
      },
      { rootMargin: '240px 0px' },
    );
    io.observe(stage);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [portalOpen]);

  useEffect(() => {
    const hero = heroRef.current;
    const canvas = flightCanvasRef.current;
    const sticky = hero?.querySelector<HTMLElement>('.eagle-sticky');
    const copy = hero?.querySelector<HTMLElement>('.eagle-copy');
    const layer = canvas?.closest('.flight-frame');
    if (!hero || !canvas || !sticky || !layer) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const phone = window.matchMedia('(max-width: 850px)');
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx || reduced.matches) { hero.classList.add('is-flight-done'); return; }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const lowBandwidth = !!connection?.saveData || /^(slow-2g|2g|3g)$/.test(connection?.effectiveType || '');
    const controller = new AbortController();
    let raf = 0;
    let disposed = false;
    let lastProgress = 0;
    let direction = 1;
    let paintedFrame = -1;
    let targetFrame = 0;
    let wanted = nearbySheets(0, 1, phone.matches);
    let heroVisible = true;
    // Compressed sheets are small enough to keep for instant reversal;
    // large decoded images must stay bounded, especially on mobile Safari.
    const buffered = new Map<number, Blob>();
    const fetching = new Set<number>();
    const decoding = new Set<number>();
    const decoded = new Map<number, ImageBitmap | HTMLImageElement>();
    const failures = new Map<number, number>();
    const retryTimers = new Set<number>();

    function schedule() {
      if (!disposed && !raf) raf = requestAnimationFrame(paint);
    }
    function release(image: ImageBitmap | HTMLImageElement) {
      if ('close' in image) image.close();
      else image.src = '';
    }
    function trimDecoded() {
      const limit = phone.matches ? 3 : 4;
      for (const [index, image] of decoded) {
        if (wanted.includes(index)) continue;
        // Keep the most recent full-resolution frame on the canvas itself;
        // no need to retain off-screen decoded atlases to support reversals.
        release(image);
        decoded.delete(index);
      }
      while (decoded.size > limit) {
        const index = [...decoded.keys()].sort((a, b) => wanted.indexOf(b) - wanted.indexOf(a))[0];
        const image = decoded.get(index);
        if (image) release(image);
        decoded.delete(index);
      }
      if (hero) hero.dataset.flightDecoded = String(decoded.size);
    }
    async function decodeImage(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
      if (typeof createImageBitmap === 'function') {
        try { return await createImageBitmap(blob); } catch { /* Older WebKit: use image decode. */ }
      }
      const url = URL.createObjectURL(blob);
      const image = new Image();
      try {
        image.decoding = 'async';
        const loaded = new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error('Flight image decode failed'));
        });
        image.src = url;
        await loaded;
        if (typeof image.decode === 'function') await image.decode().catch(() => undefined);
        return image;
      } finally { URL.revokeObjectURL(url); }
    }
    function download(index: number, priority: 'high' | 'low') {
      fetching.add(index);
      const options: RequestInit & { priority?: 'high' | 'low' } = {
        cache: 'force-cache', signal: controller.signal, priority,
      };
      void fetch(`${HERO_SHEET_BASE}sheet-${String(index + 1).padStart(2, '0')}.webp`, options)
        .then(response => {
          if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) throw new Error('Flight sheet unavailable');
          return response.blob();
        })
        .then(blob => {
          if (disposed) return;
          buffered.set(index, blob);
          failures.delete(index);
          if (hero) hero.dataset.flightBuffered = String(buffered.size);
        })
        .catch(() => {
          if (disposed) return;
          const count = (failures.get(index) || 0) + 1;
          failures.set(index, count);
          if (count < 3) {
            const timer = window.setTimeout(() => { retryTimers.delete(timer); schedule(); }, 600 * count);
            retryTimers.add(timer);
          }
        })
        .finally(() => { fetching.delete(index); if (!disposed) schedule(); });
    }
    function prepare(index: number, blob: Blob) {
      decoding.add(index);
      void decodeImage(blob).then(image => {
        if (disposed || !wanted.includes(index)) { release(image); return; }
        decoded.set(index, image);
        trimDecoded();
      }).catch(() => {
        // Corrupt/unsupported media must never hang the page or reveal a blurry frame.
        buffered.delete(index);
        failures.set(index, 3);
      }).finally(() => { decoding.delete(index); if (!disposed) schedule(); });
    }
    function pump() {
      if (disposed) return;
      const maxFetch = phone.matches ? 2 : 3;
      const maxDecode = phone.matches ? 1 : 2;
      // Near the scroll position gets priority. The remaining compressed
      // frames warm in the background on ordinary connections, not on data saver.
      const order = sheetDownloadOrder(wanted, heroVisible && !lowBandwidth);
      for (const index of order) {
        if (fetching.size >= maxFetch) break;
        if (buffered.has(index) || fetching.has(index) || (failures.get(index) || 0) >= 3) continue;
        // Retry failed files only after the cooldown; normal draws aren't a retry loop.
        if (failures.has(index) && retryTimers.size) continue;
        download(index, wanted.includes(index) ? 'high' : 'low');
      }
      for (const index of wanted) {
        if (decoding.size >= maxDecode) break;
        const blob = buffered.get(index);
        if (blob && !decoded.has(index) && !decoding.has(index)) prepare(index, blob);
      }
    }
    function showPoster() {
      if (!hero || !canvas || !layer) return;
      canvas.classList.remove('is-ready');
      layer.classList.remove('is-ready');
      paintedFrame = -1;
      hero.dataset.flightFrame = '0';
      hero.dataset.flightQuality = 'poster';
    }
    function draw(frame: number) {
      if (!hero || !ctx || !canvas || !layer || paintedFrame === frame) return;
      const { sheet, x, y } = sheetTile(frame);
      const image = decoded.get(sheet);
      if (!image) return;
      ctx.drawImage(image, x, y, FLIGHT_WIDTH, FLIGHT_HEIGHT, 0, 0, FLIGHT_WIDTH, FLIGHT_HEIGHT);
      paintedFrame = frame;
      canvas.classList.add('is-ready');
      layer.classList.add('is-ready');
      hero.dataset.flightFrame = String(frame);
      hero.dataset.flightQuality = 'full';
    }
    function paint() {
      raf = 0;
      if (!hero || !sticky) return;
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const rect = hero.getBoundingClientRect();
      heroVisible = rect.bottom > 0 && rect.top < window.innerHeight;
      const progress = scrollProgress(y, rect.top + y, hero.offsetHeight, sticky.offsetHeight);
      if (Math.abs(progress - lastProgress) > .00001) direction = progress < lastProgress ? -1 : 1;
      lastProgress = progress;
      hero.style.setProperty('--hero-progress', progress.toFixed(5));
      hero.classList.toggle('is-flight-done', progress >= .999);
      if (copy) {
        copy.style.opacity = String(Math.max(.22, 1 - progress * .55));
        copy.style.transform = `translate3d(-50%, ${progress * 28}px, 0)`;
      }
      flightHintRef.current?.classList.toggle('is-hidden', progress >= .04);
      targetFrame = frameAt(progress);
      hero.dataset.flightTarget = String(targetFrame);
      const { sheet } = sheetTile(targetFrame);
      wanted = nearbySheets(sheet, direction, phone.matches);
      trimDecoded();
      pump();
      if (decoded.has(sheet)) draw(targetFrame);
      else if (targetFrame === 0) { if (paintedFrame !== -1) showPoster(); }
      else {
        // Never upscale the old 320px preview. Keep the last clear image or
        // choose a closer full-quality frame until the exact one is decoded.
        const candidate = closestSharpFrame(targetFrame, Math.max(0, paintedFrame), decoded.keys());
        draw(candidate);
      }
    }
    showPoster();
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    window.visualViewport?.addEventListener('resize', schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(hero);
    observer.observe(sticky);
    return () => {
      disposed = true;
      controller.abort();
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.visualViewport?.removeEventListener('resize', schedule);
      if (raf) cancelAnimationFrame(raf);
      retryTimers.forEach(timer => window.clearTimeout(timer));
      decoded.forEach(release);
      decoded.clear();
      buffered.clear();
    };
  }, [portalOpen]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        nav.classList.toggle('nav-scrolled', window.scrollY > 24);
        let current = 'top';
        const threshold = nav.getBoundingClientRect().bottom + Math.min(140, window.innerHeight * .25);
        NAV_LINKS.forEach(([, id]) => { if (id !== 'challenges' && (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= threshold) current = id; });
        setActiveSection(current);
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [portalOpen]);

  useEffect(() => {
    const perched = perchedRef.current;
    if (!perched) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    if (reduced.matches || !finePointer.matches) return;

    let raf = 0;
    let targetX = 0;
    let targetY = 0;

    const paint = () => {
      raf = 0;
      perched.style.transform = `translate3d(${targetX * 10}px, ${targetY * 6}px, 0)`;
    };

    const onMove = (event: MouseEvent) => {
      targetX = (event.clientX / window.innerWidth - 0.5) * 2;
      targetY = (event.clientY / window.innerHeight - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(paint);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [portalOpen]);

  useEffect(() => {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const sections = Array.from(document.querySelectorAll<HTMLElement>(
      'main > section:not(.eagle-stage), .gymx-marquee'
    ));
    sections.forEach((section) => section.classList.add('scroll-reveal'));
    const items = Array.from(document.querySelectorAll<HTMLElement>(
      '.program-card, .coach-card, .facility-tile, .plan-card, .stats > div, .contact-grid > *'
    ));
    items.forEach((item, index) => {
      item.classList.add('scroll-reveal-item');
      item.style.setProperty('--reveal-delay', `${(index % 4) * 70}ms`);
    });
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -40px 0px' });
    [...sections, ...items].forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [portalOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setMenuOpen(false); menuToggleRef.current?.focus(); }
    };
    const onOutside = (event: PointerEvent) => { if (event.target instanceof Node && !navRef.current?.contains(event.target)) setMenuOpen(false); };
    const onResize = () => { if (window.innerWidth > 1100) setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown',onOutside);
    window.addEventListener('resize',onResize);
    mobileNavRef.current?.querySelector<HTMLElement>('a, button')?.focus();
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown',onOutside);
      window.removeEventListener('resize',onResize);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!accessChoiceOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    accessRef.current?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAccessChoiceOpen(false);
      if (event.key === 'Tab') {
        const nodes = accessRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href]');
        if (!nodes?.length) return;
        const first=nodes[0],last=nodes[nodes.length-1];
        if (event.shiftKey && document.activeElement===first) {event.preventDefault();last.focus();}
        else if (!event.shiftKey && document.activeElement===last) {event.preventDefault();first.focus();}
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
      if(previousFocus?.isConnected)previousFocus.focus();
    };
  }, [accessChoiceOpen]);

  const openChallenges = () => {
    setMenuOpen(false);
    setAccessChoiceOpen(false);
    onChallenges();
  };
  const scrollTo = (id: string) => {
    if (id === 'challenges') { openChallenges(); return; }
    setMenuOpen(false);
    const target=document.getElementById(id);
    if(!target)return;
    setActiveSection(id);
    const bypassFlight=id!=='top'&&!heroRef.current?.classList.contains('is-flight-done');
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(id==='top')window.scrollTo({top:0,behavior:reduced?'auto':'smooth'});
    else target.scrollIntoView({ behavior: bypassFlight||reduced?'auto':'smooth' });
  };

  const navLink = (label:string,id:string, mobileShortcut=false) => {
    const challenge = id==='challenges';
    return <a key={id} href={`#${id}`} className={`${challenge?'nav-challenge':''}${challenge&&hasChallenges?' nav-challenge-active':''}${mobileShortcut?' nav-mobile-challenge':''}`}
      aria-current={!challenge && activeSection===id?'location':undefined}
      aria-label={challenge&&hasChallenges?`${label}، ${activity.count.toLocaleString('fa-IR')} ${challengeLabel}`:undefined}
      onClick={e=>{ e.preventDefault(); scrollTo(id); }}>
      {challenge&&<Icon name="trophy" size={17}/>}<span>{label}</span>
      {challenge&&hasChallenges&&<span className="nav-challenge-dot" aria-hidden="true"/>}
      {challenge&&hasChallenges&&<small className="nav-challenge-label" aria-hidden="true">{activity.mode==='demo'?'نمونه':'فعال'}</small>}
    </a>;
  };

  if (trainerDashboardOpen) {
    return (
      <Suspense fallback={<div className="panel-fallback" role="status">در حال بارگذاری پنل مربی…</div>}>
        <TrainerDashboard onExit={() => setTrainerDashboardOpen(false)} onChallenges={openChallenges} challengeActivity={activity} />
      </Suspense>
    );
  }
  if (memberPortalOpen) {
    return (
      <Suspense fallback={<div className="panel-fallback" role="status">در حال بارگذاری پنل اعضا…</div>}>
        <MemberPortal onExit={() => setMemberPortalOpen(false)} onChallenges={openChallenges} challengeActivity={activity} />
      </Suspense>
    );
  }

  return <div className="site-shell">
    <a className="skip-link" href="#main-content" onClick={e=>{e.preventDefault();scrollTo('main-content');document.getElementById('main-content')?.focus({preventScroll:true});}}>رفتن به محتوا</a>
    <header ref={navRef} className={`nav ${menuOpen ? 'nav-open' : ''}`}>
      <a className="brand" href="#top" onClick={(e) => { e.preventDefault(); scrollTo('top'); }}>
        <span className="brand-mark">ش</span>
        <span className="brand-text">باشگاه<small>شاهین</small></span>
      </a>
      <nav className="desktop-links" aria-label="ناوبری اصلی">
        {NAV_LINKS.map(([label, id]) => navLink(label,id))}
      </nav>
      <div className="nav-actions">
        <button type="button" className="nav-member-link" onClick={() => { setMenuOpen(false); setTrainerDashboardOpen(true); }}>پنل مربی</button>
        <button type="button" className="nav-member-link" onClick={() => { setMenuOpen(false); setMemberPortalOpen(true); }}>پنل اعضا</button>
        <button type="button" className="nav-cta" onClick={() => { setMenuOpen(false); setAccessChoiceOpen(true); }}>ورود به پنل <Icon name="arrow" size={16} /></button>
      </div>
      {navLink('چالش‌ها','challenges',true)}
      <button
        ref={menuToggleRef}
        type="button"
        className="menu-toggle"
        aria-label={menuOpen ? 'بستن منو' : 'باز کردن منو'}
        aria-expanded={menuOpen}
        aria-controls="mobile-nav"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <Icon name={menuOpen ? 'close' : 'menu'} />
      </button>
      {menuOpen && (
        <nav ref={mobileNavRef} id="mobile-nav" className="mobile-links" aria-label="منوی موبایل">
          {NAV_LINKS.map(([label, id]) => navLink(label,id))}
          <button type="button" className="nav-member-link" onClick={() => { setMenuOpen(false); setTrainerDashboardOpen(true); }}>پنل مربی</button>
          <button type="button" className="nav-member-link" onClick={() => { setMenuOpen(false); setMemberPortalOpen(true); }}>پنل اعضا</button>
          <button type="button" className="mobile-cta" onClick={() => { setMenuOpen(false); setAccessChoiceOpen(true); }}>ورود به پنل <Icon name="arrow" size={16} /></button>
        </nav>
      )}
    </header>

    <main id="top">
      <section className="eagle-stage" ref={heroRef} aria-label="معرفی سینمایی باشگاه شاهین">
        <div className="eagle-sticky">
          <div className="hero-atmosphere" aria-hidden="true">
            <span className="hero-glow hero-glow-a" />
            <span className="hero-glow hero-glow-b" />
            <span className="hero-grid" />
          </div>
          <div className="grain" aria-hidden="true" />
          <div className="hero-vignette" aria-hidden="true" />
          <div className="flight-stage" aria-hidden="true">
            <div className="flight-frame">
              <div className="flight-fallback" />
              <div className="flight-layer">
                <canvas
                  ref={flightCanvasRef}
                  className="flight-video"
                  width={FLIGHT_WIDTH}
                  height={FLIGHT_HEIGHT}
                />
              </div>
              <div ref={perchedRef} className="perched-eagle" />
            </div>
          </div>
          <div className="eagle-copy">
            <p className="eyebrow hero-enter hero-enter-1"><span /> تأسیس ۱۳۹۳ · ایران</p>
            <h1 className="hero-title hero-enter hero-enter-2">
              <span className="hero-brand">شاهین</span>
              <span className="hero-title-line">باشگاه <em>بدنسازی</em></span>
            </h1>
          </div>
          <div className="hero-meta hero-enter hero-enter-3">
            <span>برای ورود اسکرول کنید</span>
            <span className="scroll-line"><i /></span>
            <span>۰۱ / ۰۶</span>
          </div>
          <div ref={flightHintRef} className="flight-note hero-enter hero-enter-3"><span className="pulse-dot" /> شاهین را بیدار کنید</div>
          <div className="hero-corner hero-corner-left">شاهین / ۰۰۱</div>
          <div className="hero-corner hero-corner-right">بدون بهانه</div>
        </div>
      </section>

      <section className="reference-header" id="main-content" tabIndex={-1} aria-label="هدر تصویری باشگاه شاهین">
        <div className="reference-frame">
          <img
            src={HEADER_IMAGE_SRC}
            alt="تمرین قدرتی بانوان و آقایان در باشگاه شاهین"
            width={1600}
            height={1280}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
          />
          <svg
            className="duo-light-overlay"
            viewBox="0 0 960 768"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {bodyContours.map((person) => (
              <g key={person.id} className={`duo-light duo-light-${person.id}`}>
                <path d={person.outline} pathLength={1000} className="duo-light-base" />
                <path d={person.outline} pathLength={1000} className="duo-light-trail" />
                <path d={person.outline} pathLength={1000} className="duo-light-core" />
                <path d={person.outline} pathLength={1000} className="duo-light-tip" />
              </g>
            ))}
          </svg>
        </div>
      </section>

      <div className="club-quick-actions section-wrap" aria-label="دسترسی سریع باشگاه">
        <div><h2>تمرین خودت را آغاز کن.</h2><p>برنامه‌ها، رقابت‌ها و عضویت در باشگاه شاهین</p></div>
        <div className="club-quick-buttons"><a className="button button-primary" href="#membership" onClick={e=>{e.preventDefault();scrollTo('membership');}}>مشاهده عضویت <Icon name="arrow" size={18}/></a><a className={`button button-ghost ${hasChallenges?'quick-challenge-active':''}`} href="#challenges" onClick={e=>{e.preventDefault();openChallenges();}}><Icon name="trophy" size={18}/> چالش‌ها {hasChallenges&&<span className="nav-challenge-dot" aria-hidden="true"/>}</a></div>
      </div>

      <div className="gymx-marquee" aria-label="رشته‌های تمرینی باشگاه">
        <div className="gymx-marquee-track" aria-hidden="true">
          <span>بدنسازی</span><b>✳</b><span>تمرین قدرتی</span><b>✳</b><span>کراس‌فیت</span><b>✳</b><span>مربی خصوصی</span><b>✳</b><span>فیتنس</span><b>✳</b>
          <span>بدنسازی</span><b>✳</b><span>تمرین قدرتی</span><b>✳</b><span>کراس‌فیت</span><b>✳</b><span>مربی خصوصی</span><b>✳</b><span>فیتنس</span><b>✳</b>
        </div>
      </div>

      <section className="manifesto" id="about">
        <div className="section-wrap manifesto-layout">
          <div className="manifesto-copy">
            <p className="eyebrow dark">استاندارد شاهین</p>
            <h2>برای<br /><em>قوی‌تر شدن.</em></h2>
            <p className="lead">اینجا فقط یک باشگاه نیست؛ میدان اثبات آدم‌هایی است که نمی‌خواهند مثل قبل بمانند.</p>
            <p>باشگاه بدنسازی شاهین، تمرین حرفه‌ای، جامعه‌ای قدرتمند و استانداردی بی‌رقیب را زیر یک سقف جمع کرده است. هر تکرار هدفی دارد و هر جلسه شما را یک قدم جلوتر می‌برد.</p>
            <a className="text-link" href="#programs" onClick={(e) => { e.preventDefault(); scrollTo('programs'); }}>فلسفه ما <Icon name="arrow" size={16} /></a>
          </div>

          <div
            className="pose-stage"
            onPointerLeave={() => {
              setActivePoseIndex(null);
              const focused = document.activeElement;
              if (focused instanceof HTMLElement && focused.classList.contains('pose-cell')) {
                focused.blur();
              }
            }}
          >
            <div
              className="pose-grid"
              style={{ ['--pose-cols' as string]: POSE_GRID_COLS }}
              aria-label="نمایش فیگورهای تمرینی"
            >
              {Array.from({ length: POSE_GRID_TOTAL }, (_, index) => {
                const pose = poseFigures[index % poseFigures.length];
                const isActive = activePoseIndex === index;
                return (
                  <button
                    key={index}
                    type="button"
                    className={`pose-cell${isActive ? ' is-active' : ''}`}
                    aria-label={`نمایش ${pose.label}`}
                    onPointerEnter={() => setActivePoseIndex(index)}
                    onFocus={() => setActivePoseIndex(index)}
                    onBlur={() => setActivePoseIndex((current) => (current === index ? null : current))}
                  >
                    <img
                      className="pose-cell-img"
                      src={pose.src}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      fetchPriority="low"
                      draggable={false}
                    />
                  </button>
                );
              })}
            </div>
            <p className="pose-hint">برای دیدن حرکت، روی تصویر بروید یا آن را لمس کنید.</p>
          </div>
        </div>
        <div className="stats section-wrap">
          <div><strong>۱۲</strong><span>سال<br />تجربه</span></div>
          <div><strong>۴.۹</strong><span>امتیاز<br />اعضا</span></div>
          <div><strong>۲.۴k</strong><span>زندگی<br />متفاوت</span></div>
          <div><strong>۲۴/۷</strong><span>دسترسی<br />اعضا</span></div>
        </div>
      </section>

      <section className="programs section-wrap" id="programs">
        <div className="section-heading">
          <div>
            <p className="eyebrow dark">خدمات ما</p>
            <h2>با <em>هدف</em> تمرین کنید.</h2>
          </div>
          <p>برنامه‌هایی طراحی‌شده برای رسیدن به نقطه‌ای که هستید و عبور از چیزی که فکر می‌کردید ممکن است.</p>
        </div>
        <div className="program-grid">
          {programs.map((p) => (
            <article className="program-card" key={p.number}>
              
              <div>
                <p className="card-tag">{p.tag}</p>
                <h3>{p.title}</h3>
                <p>{p.detail}</p>
                <a className="round-arrow" href="#contact" aria-label={`درخواست ${p.title}`} onClick={(e) => { e.preventDefault(); scrollTo('contact'); }}><Icon name="arrow" size={18} /></a>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="coaches dark-section" id="coaches">
        <div className="section-wrap">
          <div className="section-heading light">
            <div>
              <p className="eyebrow">تیم مربیان</p>
              <h2>برتری خود را <em>بسازید.</em></h2>
            </div>
            <p>مربیانی که مسیر را رفته‌اند و می‌دانند چطور بهترین نسخه شما را بیرون بکشند.</p>
          </div>
          <div className="coach-grid">
            {coaches.map((coach, i) => (
              <article className={`coach-card coach-card-${i + 1}`} key={coach.name}>
                <div className={`coach-photo coach-${i + 1}`}>
                  <img src={coach.image} alt={`تصویر نمونه مربی در فضای باشگاه؛ تخصص ${coach.focus}`} width={640} height={800} loading="lazy" decoding="async" />
                  <span>{coach.initials}</span>
  
                </div>
                <div className="coach-info">
                  <h3>{coach.name}</h3>
                  <p>{coach.role}</p>
                  <small>{coach.focus}</small>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="facilities section-wrap" id="facilities">
        <div className="facilities-head">
          <div>
            <p className="eyebrow dark">فضای تمرین شاهین</p>
            <h2>جایی برای<br /><em>قوی‌تر شدن.</em></h2>
          </div>
          <p>از سالن وزنه تا لحظهٔ آخر هر ست؛ فضای واقعی تمرین را از نزدیک ببینید.</p>
        </div>
        <div className="facility-gallery">
          <figure className="facility-tile tile-large">
            <img src={`${import.meta.env.BASE_URL}assets/gym-floor.jpg`} alt="نمای سالن بدنسازی و ردیف دمبل‌ها" width={1200} height={900} loading="lazy" decoding="async" />
            <figcaption className="tile-label">سالن اصلی و وزنه‌های آزاد</figcaption>
          </figure>
          <figure className="facility-tile tile-tall">
            <img src={`${import.meta.env.BASE_URL}assets/free-weights.jpg`} alt="ورزشکار در حال تمرین با دمبل در باشگاه" width={800} height={1000} loading="lazy" decoding="async" />
            <figcaption className="tile-label">تمرین قدرتی با دمبل</figcaption>
          </figure>
          <figure className="facility-tile tile-small">
            <img src={`${import.meta.env.BASE_URL}assets/training-session.jpg`} alt="تمرین اسکوات با هالتر در باشگاه" width={800} height={600} loading="lazy" decoding="async" />
            <figcaption className="tile-label">تمرین با هالتر</figcaption>
          </figure>
        </div>
      </section>

      <section className="membership dark-section" id="membership">
        <div className="section-wrap">
          <div className="section-heading light">
            <div>
              <p className="eyebrow">انتخاب استاندارد شما</p>
              <h2>روی <em>خودتان</em> سرمایه‌گذاری کنید.</h2>
            </div>
            <p>بدون قراردادهای محدودکننده و هزینه‌های پنهان؛ فقط هر آنچه برای تمرین در بالاترین سطح نیاز دارید.</p>
          </div>
          <div className="plan-grid">
            {plans.map((plan) => (
              <article className={`plan-card ${plan.featured ? 'featured' : ''}`} key={plan.name}>
                {plan.featured && <div className="popular">محبوب‌ترین</div>}
                <p className="card-tag">{plan.name}</p>
                <h3><sup>$</sup>{plan.price}<small>/ ماه</small></h3>
                <p className="plan-note">{plan.note}</p>
                <ul>
                  {plan.features.map((feature) => (
                    <li key={feature}><Icon name="check" size={15} />{feature}</li>
                  ))}
                </ul>
                <button type="button" className={`button ${plan.featured ? 'button-primary' : 'button-outline'}`} onClick={() => scrollTo('contact')}>شروع کنید <Icon name="arrow" size={16} /></button>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="testimonial section-wrap">
        <div className="quote-mark" aria-hidden="true">“</div>
        <blockquote>«اینجا جایی بود که قول دادن به خودم را متوقف کردم و به عمل کردن شروع کردم.»</blockquote>
        <div className="quote-person">
          <span className="avatar">ا‍م</span>
          <span><strong>آرمان م.</strong><small>عضو از سال ۱۴۰۰ · ۲۸ کیلو تغییر</small></span>
        </div>
      </section>

      <section className="contact" id="contact">
        <div className="section-wrap contact-grid">
          <div>
            <p className="eyebrow">وقتش که رسید</p>
            <h2>اولین قدم<br /><em>را بردارید.</em></h2>
            <p className="contact-lead">قوی‌ترین فصل زندگی شما با یک گفت‌وگو شروع می‌شود. فضا را ببینید، با تیم آشنا شوید و تفاوت را احساس کنید.</p>
            <div className="contact-details">
              <p><span>آدرس</span>خیابان ولیعصر، پلاک ۲۴۱۲<br />تهران، ایران</p>
              <p><span>تماس</span><a href="tel:+982112345678">۰۲۱-۱۲۳۴۵۶۷۸</a></p>
              <p><span>ساعات کاری</span>هر روز هفته · ۲۴ ساعته</p>
            </div>
          </div>
          <form className="inquiry-form" onSubmit={(e) => { e.preventDefault(); setInquiryNotice(true); }}>
            <p className="eyebrow">از اینجا شروع کنید</p>
            <p className="inquiry-note">فرم رزرو هنوز به سامانه باشگاه متصل نیست؛ اطلاعات واردشده ارسال نمی‌شود.</p>
            <label>نام شما<input required name="name" type="text" autoComplete="name" placeholder="علی رضایی" /></label>
            <label>ایمیل<input required name="email" type="email" autoComplete="email" placeholder="ali@example.com" /></label>
            <label>برای چه هدفی تمرین می‌کنید؟
              <select name="goal" defaultValue="" required>
                <option value="" disabled>هدف خود را انتخاب کنید</option>
                <option>افزایش قدرت</option>
                <option>عضله‌سازی</option>
                <option>چربی‌سوزی</option>
                <option>مربی خصوصی</option>
              </select>
            </label>
            <button className="button button-primary" type="submit">بررسی فرم رزرو <Icon name="arrow" size={18} /></button>
            {inquiryNotice&&<p className="inquiry-status" role="status">فرم کامل است؛ ثبت نهایی رزرو پس از راه‌اندازی سامانه امکان‌پذیر خواهد بود.</p>}
          </form>
        </div>
      </section>
    </main>

    <footer className="footer" id="footer">
      <div className="footer-accent" aria-hidden="true" />
      <div className="section-wrap footer-main">
        <div className="footer-brand">
          <a className="brand" href="#top" onClick={(e) => { e.preventDefault(); scrollTo('top'); }}>
            <span className="brand-mark">ش</span>
            <span className="brand-text">باشگاه<small>شاهین</small></span>
          </a>
          <p>قدرتی که می‌سازید،<br />فراتر از باشگاه با شما می‌ماند.</p>
          <div className="socials">
            <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" aria-label="اینستاگرام"><Icon name="instagram" /></a>
            <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" aria-label="فیسبوک"><Icon name="facebook" /></a>
          </div>
        </div>
        <div className="footer-column">
          <h3>دسترسی سریع</h3>
          <a href="#about" onClick={(e) => { e.preventDefault(); scrollTo('about'); }}>درباره باشگاه</a>
          <a href="#programs" onClick={(e) => { e.preventDefault(); scrollTo('programs'); }}>برنامه‌های تمرینی</a>
          <a href="#challenges" onClick={(e) => { e.preventDefault(); scrollTo('challenges'); }}>چالش‌های باشگاه</a>
          <a href="#coaches" onClick={(e) => { e.preventDefault(); scrollTo('coaches'); }}>مربیان</a>
          <a href="#membership" onClick={(e) => { e.preventDefault(); scrollTo('membership'); }}>تعرفه عضویت</a>
        </div>
        <div className="footer-column footer-contact">
          <h3>به ما سر بزنید</h3>
          <p>تهران، خیابان ولیعصر<br />پلاک ۲۴۱۲</p>
          <a href="tel:+982112345678">۰۲۱-۱۲۳۴۵۶۷۸</a>
          <span>هر روز هفته، شبانه‌روزی</span>
          <a className="footer-cta" href="#contact" onClick={(e) => { e.preventDefault(); scrollTo('contact'); }}>رزرو بازدید <Icon name="arrow" size={15} /></a>
        </div>
      </div>
      <div className="section-wrap footer-bottom">
        <span>© ۱۴۰۵ باشگاه بدنسازی شاهین. تمام حقوق محفوظ است.</span>
        <a href="#top" onClick={(e) => { e.preventDefault(); scrollTo('top'); }}>ساخته‌شده برای قوی‌تر شدن</a>
      </div>
    </footer>

    {accessChoiceOpen && (
      <div
        className="access-choice-backdrop"
        role="presentation"
        onMouseDown={(event) => { if (event.target === event.currentTarget) setAccessChoiceOpen(false); }}
      >
        <section ref={accessRef} className="access-choice" role="dialog" aria-modal="true" aria-labelledby="access-choice-title">
          <button type="button" className="access-choice-close" aria-label="بستن" onClick={() => setAccessChoiceOpen(false)}><Icon name="close" /></button>
          <p className="eyebrow dark">باشگاه شاهین</p>
          <h2 id="access-choice-title">ورود به پنل</h2>
          <p className="access-choice-description">نوع حساب خود را انتخاب کنید.</p>
          <div className="access-choice-options">
            <button type="button" onClick={() => { setAccessChoiceOpen(false); setTrainerDashboardOpen(true); }}>
              <span className="access-choice-icon"><Icon name="quote" /></span>
              <span><b>ورود مربی</b><small>مدیریت اعضا، تمرین و تغذیه</small></span>
              <Icon name="arrow" size={16} />
            </button>
            <button type="button" onClick={() => { setAccessChoiceOpen(false); setMemberPortalOpen(true); }}>
              <span className="access-choice-icon"><Icon name="check" /></span>
              <span><b>ورود عضو</b><small>مشاهدهٔ برنامهٔ تمرین و تغذیهٔ شخصی</small></span>
              <Icon name="arrow" size={16} />
            </button>
          </div>
          <div className="access-choice-note">اعضا برای ورود به شمارهٔ ثبت‌شده و کد دسترسی نیاز دارند.</div>
        </section>
      </div>
    )}
  </div>;
}

function Root() {
  const readRoute=()=>window.location.hash==='#challenges-preview'?'preview':window.location.hash==='#challenges'?'live':'site';
  const [route,setRoute]=useState(readRoute);
  const [siteMounted,setSiteMounted]=useState(route==='site');
  useEffect(()=>{
    const onHashChange=()=>{
      const next=readRoute();
      setRoute(next);
      if(next==='site')setSiteMounted(true);
    };
    window.addEventListener('hashchange',onHashChange);
    return()=>window.removeEventListener('hashchange',onHashChange);
  },[]);
  useEffect(()=>{
    document.title=route==='preview'?'پیش‌نمایش چالش‌ها | باشگاه شاهین':route==='live'?'چالش‌های ورزشی | باشگاه شاهین':'باشگاه بدنسازی شاهین';
    if(route==='site'){
      const frame=requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
      return()=>cancelAnimationFrame(frame);
    }
  },[route]);
  const open=()=>{setRoute('live');window.location.hash='challenges';window.scrollTo(0,0);};
  const openPreview=()=>{setRoute('preview');window.location.hash='challenges-preview';window.scrollTo(0,0);};
  const close=()=>{history.replaceState(null,'',window.location.pathname+window.location.search);setSiteMounted(true);setRoute('site');window.scrollTo(0,0);};
  return <>
    {siteMounted&&<div hidden={route!=='site'}><App onChallenges={open}/></div>}
    {route!=='site'&&<Suspense fallback={<div className="panel-fallback" role="status">در حال بارگذاری چالش‌ها…</div>}>{route==='preview'?<ChallengesPreview onExit={close}/>:<Challenges onExit={close} onPreview={openPreview}/>}</Suspense>}
  </>;
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><Root /></React.StrictMode>);
