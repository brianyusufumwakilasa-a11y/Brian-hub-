import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Instagram,
  Mail,
  MessageCircle,
  Phone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AdItem } from '../shared/types';
import { renderAdBackdropToCanvas, safeExternalHref } from '../utils/mediaStudio';

interface AdsBannerProps {
  ads: AdItem[];
}

export function AdsBanner({ ads }: AdsBannerProps) {
  const activeAds = ads.filter((ad) => ad.active);
  const [index, setIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscGainRef = useRef<GainNode | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const safeIndex = activeAds.length > 0 ? index % activeAds.length : 0;
  const currentAd = activeAds[safeIndex] ?? null;

  // Auto-slide every 1 minute (60 seconds) and loop continuously
  useEffect(() => {
    if (activeAds.length <= 1) return undefined;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % activeAds.length);
    }, 60000);
    return () => window.clearInterval(timer);
  }, [activeAds.length, safeIndex]);

  // Animate canvas for procedural video ads
  useEffect(() => {
    if (!currentAd || currentAd.type !== 'video' || currentAd.mediaUrl) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      renderAdBackdropToCanvas(canvas, currentAd, (now - start) / 1000);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [currentAd]);

  // Handle sound for procedural video ad when user taps to unmute
  useEffect(() => {
    const isProceduralVideoAd = currentAd?.type === 'video' && !currentAd.mediaUrl;
    if (!isProceduralVideoAd || isMuted) {
      if (oscGainRef.current && audioCtxRef.current) {
        oscGainRef.current.gain.setTargetAtTime(0, audioCtxRef.current.currentTime, 0.05);
      }
      return undefined;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return undefined;

    if (!audioCtxRef.current) {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = 0.08;
      master.connect(ctx.destination);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.value = 220;
      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 329.63;

      osc1.connect(master);
      osc2.connect(master);
      osc1.start();
      osc2.start();

      audioCtxRef.current = ctx;
      oscGainRef.current = master;
    } else {
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      if (oscGainRef.current) {
        oscGainRef.current.gain.setTargetAtTime(0.08, audioCtxRef.current.currentTime, 0.05);
      }
    }

    return () => {
      if (oscGainRef.current && audioCtxRef.current) {
        oscGainRef.current.gain.setTargetAtTime(0, audioCtxRef.current.currentTime, 0.05);
      }
    };
  }, [currentAd, isMuted]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  // Sync native video element mute state
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
      videoRef.current.play().catch(() => {});
    }
  }, [currentAd, isMuted]);

  if (!currentAd) return null;

  const whatsappDigits = currentAd.whatsapp.replace(/[^0-9]/g, '');
  const whatsappHref = whatsappDigits ? `https://wa.me/${whatsappDigits}` : '#';
  const phoneClean = currentAd.phone.replace(/[^0-9+]/g, '');
  const phoneHref = phoneClean ? `tel:${phoneClean}` : '#';
  const instagramHref = safeExternalHref(currentAd.instagram);
  const emailHref = currentAd.email ? `mailto:${currentAd.email.trim()}` : '#';

  const handleSwipeStart = (x: number, y: number) => {
    if (activeAds.length <= 1) return;
    swipeStartRef.current = { x, y };
  };

  const handleSwipeEnd = (x: number, y: number) => {
    if (activeAds.length <= 1 || !swipeStartRef.current) return;
    const dx = x - swipeStartRef.current.x;
    const dy = y - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
    if (dx < 0) {
      setIndex((prev) => (prev + 1) % activeAds.length);
    } else {
      setIndex((prev) => (prev - 1 + activeAds.length) % activeAds.length);
    }
  };

  return (
    <div className="flex flex-col">
      <section
        aria-label="Sponsored Advertisements"
        onTouchStart={(e) => {
          const touch = e.touches[0];
          if (touch) handleSwipeStart(touch.clientX, touch.clientY);
        }}
        onTouchEnd={(e) => {
          const touch = e.changedTouches[0];
          if (touch) handleSwipeEnd(touch.clientX, touch.clientY);
        }}
        onMouseDown={(e) => handleSwipeStart(e.clientX, e.clientY)}
        onMouseUp={(e) => handleSwipeEnd(e.clientX, e.clientY)}
        className="relative rounded-3xl overflow-hidden border border-white/15 bg-[#13161E] select-none touch-pan-y"
      >
        {/* Media Surface */}
        <div className="relative min-h-[220px] sm:min-h-[250px] flex flex-col justify-between">
        {currentAd.type === 'video' ? (
          currentAd.mediaUrl ? (
            <video
              ref={videoRef}
              key={currentAd.id}
              src={currentAd.mediaUrl}
              autoPlay
              loop
              muted={isMuted}
              playsInline
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <canvas
              ref={canvasRef}
              width={960}
              height={420}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )
        ) : (
          <img
            src={currentAd.mediaUrl}
            alt={currentAd.title}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}

        {/* Scrim for guaranteed text contrast */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/95 via-[#09090B]/70 to-black/45" />

        {/* Top Row: Sponsored Label + Sound Toggle + Slide Arrows */}
        <div className="relative z-10 px-4 pt-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-amber-300">
            <span className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/35 text-amber-200">
              Sponsored
            </span>
            <span className="text-slate-300 font-normal hidden sm:inline">
              {currentAd.type === 'video' ? 'Video Ad' : 'Featured Partner'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {currentAd.type === 'video' && (
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                className="min-h-[40px] px-3 rounded-xl bg-black/60 backdrop-blur-md border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5"
              >
                {isMuted ? (
                  <>
                    <VolumeX className="w-4 h-4 text-amber-300" />
                    <span>Tap to Unmute</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 text-emerald-400" />
                    <span>Sound On</span>
                  </>
                )}
              </button>
            )}

            {activeAds.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setIndex((prev) => (prev - 1 + activeAds.length) % activeAds.length)
                  }
                  aria-label="Previous ad"
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-black/55 backdrop-blur-md border border-white/15 text-white flex items-center justify-center hover:bg-black/75"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIndex((prev) => (prev + 1) % activeAds.length)}
                  aria-label="Next ad"
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-black/55 backdrop-blur-md border border-white/15 text-white flex items-center justify-center hover:bg-black/75"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Bottom Content: Title, Contact Line & 4 Action Buttons */}
        <div className="relative z-10 p-4 pt-6 flex flex-col gap-3">
          <div>
            <h2 className="font-display text-lg sm:text-2xl font-extrabold text-white text-balance">
              {currentAd.title}
            </h2>
            {currentAd.subtitle && (
              <p className="text-xs sm:text-sm text-slate-300 mt-1 line-clamp-2">
                {currentAd.subtitle}
              </p>
            )}
            <p className="text-xs text-emerald-300 font-medium mt-1.5">
              Advertise Here · WhatsApp: {currentAd.whatsapp || '+255 712 345 678'} · Call:{' '}
              {currentAd.phone || '+255 712 345 678'}
            </p>
          </div>

          {/* 4 Contact Method Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {currentAd.whatsapp && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3.5 rounded-xl bg-[#01875F] hover:bg-[#02996B] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
            )}
            {currentAd.phone && (
              <a
                href={phoneHref}
                className="min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Phone className="w-4 h-4 text-emerald-400" />
                <span>Call</span>
              </a>
            )}
            {currentAd.instagram && instagramHref !== '#' && (
              <a
                href={instagramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Instagram className="w-4 h-4 text-[#FE2C55]" />
                <span>Instagram</span>
              </a>
            )}
            {currentAd.email && (
              <a
                href={emailHref}
                className="min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Mail className="w-4 h-4 text-sky-400" />
                <span>Email</span>
              </a>
            )}
          </div>
        </div>
      </div>
      </section>

      {/* Small Indicator Dots Below the Ad */}
      {activeAds.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 pt-2.5" aria-label="Ad slides">
          {activeAds.map((ad, idx) => (
            <button
              key={ad.id}
              type="button"
              aria-label={`Show ad ${idx + 1}`}
              aria-current={idx === safeIndex ? 'true' : undefined}
              onClick={() => setIndex(idx)}
              className={`h-2 rounded-full transition-all ${
                idx === safeIndex ? 'w-6 bg-emerald-400' : 'w-2 bg-white/30 hover:bg-white/50'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
