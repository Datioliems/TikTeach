import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

let pluginRegistered = false;
function ensureGsapPlugins() {
  if (!pluginRegistered && typeof window !== 'undefined') {
    gsap.registerPlugin(Flip, ScrollTrigger, ScrollSmoother, SplitText);
    ScrollTrigger.config({ ignoreMobileResize: true });
    pluginRegistered = true;
  }
}

/**
 * GSAP ScrollSmoother integration for silky editorial inertia scrolling.
 * Coordinates cleanly with route transitions and reduced-motion accessibility.
 */
export function useEditorialSmoothScroll(
  wrapperRef: React.RefObject<HTMLElement | null>,
  contentRef: React.RefObject<HTMLElement | null>,
  routeKey: string,
  enabled = true,
) {
  useEffect(() => {
    ensureGsapPlugins();
    if (!enabled) return;
    const wrapper = wrapperRef.current;
    const content = contentRef.current;
    if (!wrapper || !content) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      document.documentElement.classList.add('tt-has-smoother');
      const smoother = ScrollSmoother.create({
        wrapper,
        content,
        smooth: 1.15,
        smoothTouch: 0.1,
        effects: true,
        normalizeScroll: false,
      });

      return () => {
        smoother.kill();
        document.documentElement.classList.remove('tt-has-smoother');
      };
    });

    return () => {
      mm.revert();
      document.documentElement.classList.remove('tt-has-smoother');
    };
  }, [wrapperRef, contentRef, enabled]);

  useEffect(() => {
    ensureGsapPlugins();
    const smoother = ScrollSmoother.get();
    if (smoother) {
      smoother.scrollTop(0);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [routeKey]);
}

/**
 * Scrubbed top reading/scroll progress bar driven by GSAP ScrollTrigger.
 */
export function useScrollProgressBar(
  barRef: React.RefObject<HTMLElement | null>,
  deps: React.DependencyList = []
) {
  useEffect(() => {
    ensureGsapPlugins();
    const bar = barRef.current;
    if (!bar) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        gsap.set(bar, { scaleX: 0, transformOrigin: 'left center' });
        gsap.to(bar, {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            start: 0,
            end: 'max',
            scrub: 0.2,
          },
        });
      }, bar);
      return () => ctx.revert();
    });

    return () => mm.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Smooth GSAP route fade without shifting ScrollTrigger y-coordinates.
 * Skips elements orchestrated via [data-gsap] attributes.
 */
export function usePageTransition(
  mainRef: React.RefObject<HTMLElement | null>,
  routeKey: string
) {
  useEffect(() => {
    ensureGsapPlugins();
    const el = mainRef.current;
    if (!el) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        gsap.fromTo(
          el,
          { opacity: 0 },
          {
            opacity: 1,
            duration: 0.28,
            ease: 'power2.out',
            clearProps: 'opacity',
            onComplete: () => {
              ScrollTrigger.refresh();
            },
          }
        );

        const cards = el.querySelectorAll('.tt-surface-card:not([data-gsap])');
        if (cards.length > 0 && cards.length <= 16) {
          gsap.fromTo(
            cards,
            { y: 14, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.42,
              stagger: 0.04,
              delay: 0.06,
              ease: 'power2.out',
              clearProps: 'transform,opacity',
            }
          );
        }
      }, el);
      return () => ctx.revert();
    });

    return () => mm.revert();
  }, [mainRef, routeKey]);
}

/**
 * Hero entrance choreography featuring GSAP SplitText word-by-word masked sweep,
 * curtain media reveal, staggered CTAs, and ambient floating dossier card.
 */
export function useHeroChoreography(
  rootRef: React.RefObject<HTMLElement | null>,
  deps: React.DependencyList = []
) {
  useEffect(() => {
    ensureGsapPlugins();
    const el = rootRef.current;
    if (!el) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const splitInstances: SplitText[] = [];

      const ctx = gsap.context(() => {
        const tl = gsap.timeline({
          defaults: { ease: 'power3.out', duration: 0.78 },
        });

        const kicker = el.querySelectorAll('[data-gsap="hero-kicker"]');
        const splitTitles = el.querySelectorAll<HTMLElement>('[data-gsap="hero-title"][data-gsap-split="words"]');
        const plainTitles = el.querySelectorAll<HTMLElement>('[data-gsap="hero-title"]:not([data-gsap-split="words"])');
        const copy = el.querySelectorAll('[data-gsap="hero-copy"]');
        const cta = el.querySelectorAll('[data-gsap="hero-cta"]');
        const meta = el.querySelectorAll('[data-gsap="hero-meta"]');
        const media = el.querySelectorAll('[data-gsap="hero-media"]');
        const floatCard = el.querySelectorAll('[data-gsap="hero-float"]');

        if (kicker.length) {
          tl.fromTo(
            kicker,
            { x: -18, opacity: 0 },
            { x: 0, opacity: 1, duration: 0.52, clearProps: 'transform,opacity' },
            0.03
          );
        }

        if (splitTitles.length) {
          const allWords: Element[] = [];
          splitTitles.forEach((node) => {
            const split = SplitText.create(node, {
              type: 'words',
              mask: 'words',
              wordsClass: 'tt-split-word',
              smartWrap: true,
            });
            splitInstances.push(split);
            allWords.push(...split.words);
          });
          if (allWords.length) {
            tl.fromTo(
              allWords,
              { yPercent: 115, opacity: 0 },
              {
                yPercent: 0,
                opacity: 1,
                stagger: 0.04,
                duration: 0.85,
                ease: 'power4.out',
                clearProps: 'transform,opacity',
              },
              0.08
            );
          }
        }

        if (plainTitles.length) {
          tl.fromTo(
            plainTitles,
            { y: 34, opacity: 0, clipPath: 'inset(0 0 100% 0)' },
            {
              y: 0,
              opacity: 1,
              clipPath: 'inset(0 0 0% 0)',
              stagger: 0.09,
              duration: 0.82,
              ease: 'power4.out',
              clearProps: 'transform,opacity,clipPath',
            },
            0.1
          );
        }

        if (copy.length) {
          tl.fromTo(
            copy,
            { y: 20, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.62, clearProps: 'transform,opacity' },
            0.26
          );
        }
        if (cta.length) {
          tl.fromTo(
            cta,
            { y: 18, opacity: 0 },
            { y: 0, opacity: 1, stagger: 0.08, duration: 0.55, clearProps: 'transform,opacity' },
            0.34
          );
        }
        if (meta.length) {
          tl.fromTo(
            meta,
            { y: 16, opacity: 0 },
            { y: 0, opacity: 1, stagger: 0.06, duration: 0.55, clearProps: 'transform,opacity' },
            0.42
          );
        }
        if (media.length) {
          tl.fromTo(
            media,
            { y: 36, scale: 0.94, opacity: 0, clipPath: 'inset(10% 0 10% 0 round 12px)' },
            {
              y: 0,
              scale: 1,
              opacity: 1,
              clipPath: 'inset(0% 0 0% 0 round 12px)',
              duration: 0.94,
              ease: 'power3.out',
              clearProps: 'transform,opacity,clipPath',
            },
            0.14
          );
        }
        if (floatCard.length) {
          tl.fromTo(
            floatCard,
            { y: 24, scale: 0.92, opacity: 0 },
            { y: 0, scale: 1, opacity: 1, duration: 0.65, clearProps: 'opacity,scale' },
            0.44
          );
          gsap.to(floatCard, {
            y: -7,
            duration: 2.8,
            ease: 'sine.inOut',
            yoyo: true,
            repeat: -1,
            delay: 1.15,
          });
        }
      }, el);

      return () => {
        ctx.revert();
        splitInstances.forEach((s) => s.revert());
      };
    });

    return () => mm.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Full ScrollTrigger choreography: Hero multi-plane parallax, collection card
 * curtain + stagger reveals, continuous scrubbed card image parallax, line-draws,
 * scrubbed vertical rails, numeric count-ups, marquee, 3D tilt, and sticky pinning.
 */
export function useScrollChoreography(
  rootRef: React.RefObject<HTMLElement | null>,
  deps: React.DependencyList = []
) {
  useEffect(() => {
    ensureGsapPlugins();
    const el = rootRef.current;
    if (!el) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const cleanupListeners: (() => void)[] = [];
      let disposed = false;

      const ctx = gsap.context(() => {
        // 0. Scrubbed multi-plane Hero parallax on scroll
        gsap.utils.toArray<HTMLElement>('[data-gsap="hero-section"]', el).forEach((heroSec) => {
          const textPlane = heroSec.querySelector('[data-gsap="hero-scroll-text"]');
          const mediaPlane = heroSec.querySelector('[data-gsap="hero-scroll-media"]');
          const floatPlane = heroSec.querySelector('[data-gsap="hero-float-scroll"]');

          if (textPlane) {
            gsap.to(textPlane, {
              y: -64,
              opacity: 0.3,
              ease: 'none',
              scrollTrigger: {
                trigger: heroSec,
                start: 'top top',
                end: 'bottom top',
                scrub: 0.75,
              },
            });
          }

          if (mediaPlane) {
            gsap.to(mediaPlane, {
              y: 48,
              scale: 1.025,
              ease: 'none',
              scrollTrigger: {
                trigger: heroSec,
                start: 'top top',
                end: 'bottom top',
                scrub: 0.75,
              },
            });
          }

          if (floatPlane) {
            gsap.to(floatPlane, {
              y: -52,
              ease: 'none',
              scrollTrigger: {
                trigger: heroSec,
                start: 'top top',
                end: 'bottom top',
                scrub: 0.55,
              },
            });
          }
        });

        // 1. Single-element upward editorial reveals
        gsap.utils.toArray<HTMLElement>('[data-gsap="reveal-up"]', el).forEach((node) => {
          gsap.from(node, {
            y: 36,
            opacity: 0,
            duration: 0.8,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: node,
              start: 'top 90%',
              once: true,
            },
          });
        });

        // 2. Staggered collection card / list groups + nested curtain photo reveals
        gsap.utils.toArray<HTMLElement>('[data-gsap="stagger-group"]', el).forEach((group) => {
          const items = group.querySelectorAll('[data-gsap="stagger-item"]');
          if (!items.length) return;
          gsap.from(items, {
            y: 46,
            scale: 0.96,
            opacity: 0,
            duration: 0.84,
            stagger: 0.12,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: group,
              start: 'top 87%',
              once: true,
            },
          });

          const curtains = group.querySelectorAll('[data-gsap="card-curtain"]');
          if (curtains.length) {
            gsap.fromTo(
              curtains,
              { clipPath: 'inset(100% 0% 0% 0%)' },
              {
                clipPath: 'inset(0% 0% 0% 0%)',
                duration: 0.95,
                stagger: 0.12,
                ease: 'power3.out',
                clearProps: 'clipPath',
                scrollTrigger: {
                  trigger: group,
                  start: 'top 87%',
                  once: true,
                },
              }
            );
          }
        });

        // 3. Hairline horizontal architectural rule draws
        gsap.utils.toArray<HTMLElement>('[data-gsap="line-draw"]', el).forEach((line) => {
          gsap.from(line, {
            scaleX: 0,
            transformOrigin: 'left center',
            duration: 0.9,
            ease: 'power2.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: line,
              start: 'top 92%',
              once: true,
            },
          });
        });

        // 4. Scrubbed vertical timeline rail fill
        gsap.utils.toArray<HTMLElement>('[data-gsap="line-draw-y"]', el).forEach((rail) => {
          gsap.fromTo(
            rail,
            { scaleY: 0, transformOrigin: 'top center' },
            {
              scaleY: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: rail.parentElement || rail,
                start: 'top 75%',
                end: 'bottom 65%',
                scrub: 0.45,
              },
            }
          );
        });

        // 5. Scrubbed parallax photography (sections & collection cards)
        gsap.utils.toArray<HTMLElement>('[data-gsap="parallax-img"]', el).forEach((img) => {
          gsap.fromTo(
            img,
            { yPercent: -6, scale: 1.09 },
            {
              yPercent: 6,
              scale: 1.09,
              ease: 'none',
              scrollTrigger: {
                trigger: img.parentElement || img,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.65,
              },
            }
          );
        });

        gsap.utils.toArray<HTMLElement>('[data-gsap="card-parallax-img"]', el).forEach((img) => {
          gsap.fromTo(
            img,
            { yPercent: -7, scale: 1.12 },
            {
              yPercent: 7,
              scale: 1.12,
              ease: 'none',
              scrollTrigger: {
                trigger: img.closest('article, a') || img.parentElement || img,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.6,
              },
            }
          );
        });

        // 6. Numeric count-up metrics
        gsap.utils.toArray<HTMLElement>('[data-gsap="counter"]', el).forEach((counterEl) => {
          const target = Number(counterEl.dataset.countTarget || '0');
          const suffix = counterEl.dataset.countSuffix || '';
          const stateObj = { val: 0 };
          gsap.to(stateObj, {
            val: target,
            duration: 1.15,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: counterEl,
              start: 'top 92%',
              once: true,
            },
            onUpdate: () => {
              counterEl.textContent = `${Math.round(stateObj.val)}${suffix}`;
            },
          });
        });

        // 7. Seamless GSAP horizontal marquee track (pauses smoothly on hover)
        gsap.utils.toArray<HTMLElement>('[data-gsap="marquee-track"]', el).forEach((track) => {
          const tween = gsap.to(track, {
            xPercent: -50,
            duration: 28,
            ease: 'none',
            repeat: -1,
          });
          const onEnter = () => tween.pause();
          const onLeave = () => tween.resume();
          track.addEventListener('mouseenter', onEnter);
          track.addEventListener('mouseleave', onLeave);
          cleanupListeners.push(() => {
            track.removeEventListener('mouseenter', onEnter);
            track.removeEventListener('mouseleave', onLeave);
          });
        });

        // 8. Desktop ScrollTrigger sticky-aside pinning (works seamlessly inside ScrollSmoother)
        if (window.matchMedia('(min-width: 1024px)').matches) {
          gsap.utils.toArray<HTMLElement>('[data-gsap="sticky-aside"]', el).forEach((aside) => {
            const parentGrid = aside.parentElement;
            if (!parentGrid) return;
            ScrollTrigger.create({
              trigger: aside,
              start: 'top 96px',
              endTrigger: parentGrid,
              end: 'bottom bottom',
              pin: true,
              pinSpacing: false,
            });
          });
        }

        // 9. Interactive 3D perspective card tilt + magnetic primary buttons (pointer devices)
        if (window.matchMedia('(hover: hover)').matches) {
          gsap.utils.toArray<HTMLElement>('[data-gsap="tilt-card"]', el).forEach((card) => {
            gsap.set(card, { transformPerspective: 900, transformStyle: 'preserve-3d' });
            const qRotX = gsap.quickTo(card, 'rotationX', { duration: 0.35, ease: 'power2.out' });
            const qRotY = gsap.quickTo(card, 'rotationY', { duration: 0.35, ease: 'power2.out' });
            const qY = gsap.quickTo(card, 'y', { duration: 0.35, ease: 'power2.out' });

            const onMove = (e: MouseEvent) => {
              const rect = card.getBoundingClientRect();
              const nx = (e.clientX - rect.left) / rect.width - 0.5;
              const ny = (e.clientY - rect.top) / rect.height - 0.5;
              qRotX(-ny * 5.5);
              qRotY(nx * 5.5);
              qY(-4);
            };
            const onLeave = () => {
              qRotX(0);
              qRotY(0);
              qY(0);
            };
            card.addEventListener('mousemove', onMove);
            card.addEventListener('mouseleave', onLeave);
            cleanupListeners.push(() => {
              card.removeEventListener('mousemove', onMove);
              card.removeEventListener('mouseleave', onLeave);
            });
          });

          gsap.utils.toArray<HTMLElement>('[data-gsap="magnetic"]', el).forEach((btn) => {
            const qX = gsap.quickTo(btn, 'x', { duration: 0.3, ease: 'power2.out' });
            const qY = gsap.quickTo(btn, 'y', { duration: 0.3, ease: 'power2.out' });
            const onMove = (e: MouseEvent) => {
              const rect = btn.getBoundingClientRect();
              const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 10;
              const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 8;
              qX(dx);
              qY(dy);
            };
            const onLeave = () => {
              qX(0);
              qY(0);
            };
            btn.addEventListener('mousemove', onMove);
            btn.addEventListener('mouseleave', onLeave);
            cleanupListeners.push(() => {
              btn.removeEventListener('mousemove', onMove);
              btn.removeEventListener('mouseleave', onLeave);
            });
          });
        }
      }, el);

      const settleTimer = window.setTimeout(() => {
        if (!disposed) ScrollTrigger.refresh();
      }, 220);

      if (typeof document !== 'undefined' && document.fonts?.ready) {
        document.fonts.ready.then(() => {
          if (!disposed) ScrollTrigger.refresh();
        });
      }

      return () => {
        disposed = true;
        window.clearTimeout(settleTimer);
        cleanupListeners.forEach((fn) => fn());
        ctx.revert();
      };
    });

    return () => mm.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Re-staggers dynamic grid items whenever filters/sorting change.
 */
export function useFilterStagger(
  containerRef: React.RefObject<HTMLElement | null>,
  selector: string,
  deps: React.DependencyList
) {
  useEffect(() => {
    ensureGsapPlugins();
    const el = containerRef.current;
    if (!el) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const items = el.querySelectorAll(selector);
        if (!items.length) return;
        gsap.fromTo(
          items,
          { y: 20, scale: 0.97, opacity: 0 },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            duration: 0.48,
            stagger: 0.055,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
          }
        );
      }, el);
      return () => ctx.revert();
    });

    return () => mm.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Smooth GSAP slide-over drawer + item stagger when opened.
 */
export function useDrawerChoreography(
  drawerRef: React.RefObject<HTMLElement | null>,
  open: boolean
) {
  useEffect(() => {
    if (!open) return;
    ensureGsapPlugins();
    const el = drawerRef.current;
    if (!el) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        gsap.fromTo(
          el,
          { xPercent: 100 },
          { xPercent: 0, duration: 0.42, ease: 'power3.out', clearProps: 'transform' }
        );
        const cards = el.querySelectorAll('[data-gsap="drawer-item"]');
        if (cards.length) {
          gsap.fromTo(
            cards,
            { x: 24, opacity: 0 },
            {
              x: 0,
              opacity: 1,
              duration: 0.4,
              stagger: 0.06,
              delay: 0.14,
              ease: 'power2.out',
              clearProps: 'transform,opacity',
            }
          );
        }
      }, el);
      return () => ctx.revert();
    });

    return () => mm.revert();
  }, [drawerRef, open]);
}

/**
 * Imperative panel crossfade for interactive tabs/stage switchers.
 */
export function animatePanelSwap(node: HTMLElement | null) {
  if (!node) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gsap.fromTo(
    node,
    { y: 12, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.36, ease: 'power2.out', clearProps: 'transform,opacity' }
  );
}

/**
 * GSAP Flip grid reordering hook. Call captureFlip() right before changing
 * filter/sort state so React's DOM commit smoothly morphs existing cards and
 * gently introduces newly matched ones.
 */
export function useFlipLayout(
  containerRef: React.RefObject<HTMLElement | null>,
  selector: string,
  deps: React.DependencyList
) {
  const flipStateRef = useRef<Flip.FlipState | null>(null);

  const captureFlip = useCallback(() => {
    ensureGsapPlugins();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const container = containerRef.current;
    if (!container) return;
    const targets = container.querySelectorAll(selector);
    if (targets.length > 0) {
      flipStateRef.current = Flip.getState(targets, { props: 'opacity' });
    }
  }, [containerRef, selector]);

  useLayoutEffect(() => {
    const prevState = flipStateRef.current;
    if (!prevState) return;
    flipStateRef.current = null;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const container = containerRef.current;
    if (!container) return;
    const targets = container.querySelectorAll(selector);
    if (!targets.length) return;

    Flip.from(prevState, {
      targets,
      duration: 0.48,
      ease: 'power3.out',
      stagger: 0.035,
      prune: true,
      onEnter: (elements) =>
        gsap.fromTo(
          elements,
          { opacity: 0, y: 16, scale: 0.96 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.42,
            stagger: 0.04,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
          }
        ),
    });

    ScrollTrigger.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return captureFlip;
}

/**
 * Smoothly tweens a numeric readout when values change interactively.
 */
export function useAnimatedNumber(
  nodeRef: React.RefObject<HTMLElement | null>,
  value: number,
  formatter: (v: number) => string
) {
  const prevValueRef = useRef(value);

  useEffect(() => {
    const el = nodeRef.current;
    if (!el) return;
    const from = prevValueRef.current;
    prevValueRef.current = value;

    if (from === value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.textContent = formatter(value);
      return;
    }

    const obj = { val: from };
    const tween = gsap.to(obj, {
      val: value,
      duration: 0.45,
      ease: 'power2.out',
      onUpdate: () => {
        el.textContent = formatter(Math.round(obj.val));
      },
      onComplete: () => {
        el.textContent = formatter(value);
      },
    });
    return () => {
      tween.kill();
    };
  }, [nodeRef, value, formatter]);
}

/**
 * Tactile GSAP micro-pulse for header counters and shortlist confirmations.
 */
export function animatePulseBadge(node: HTMLElement | null) {
  if (!node) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gsap.fromTo(
    node,
    { scale: 1 },
    { scale: 1.07, duration: 0.16, yoyo: true, repeat: 1, ease: 'power2.out', clearProps: 'scale' }
  );
}
