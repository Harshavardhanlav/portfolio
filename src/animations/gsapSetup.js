import { useEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

let activeLenis = null;

export function initLenis() {
  const lenis = new Lenis({
    lerp: 0.15,
    smoothWheel: true,
    wheelMultiplier: 1,
    touchMultiplier: 1.2,
    anchors: true,
  });
  activeLenis = lenis;

  const updateScrollTrigger = () => ScrollTrigger.update();
  lenis.on('scroll', updateScrollTrigger);

  const updateLenis = (time) => lenis.raf(time * 1000);
  gsap.ticker.add(updateLenis);
  gsap.ticker.lagSmoothing(0);

  return {
    lenis,
    destroy() {
      gsap.ticker.remove(updateLenis);
      lenis.off('scroll', updateScrollTrigger);
      lenis.destroy();
      if (activeLenis === lenis) activeLenis = null;
    },
  };
}

export function getActiveLenis() {
  return activeLenis;
}

export function useCinematicReveal(targetRef, options = {}) {
  useEffect(() => {
    const el = targetRef.current;

    if (!el) return undefined;

    const config = {
      opacity: 0,
      y: 48,
      duration: 1.1,
      ease: 'power3.out',
      ...options,
    };

    const animation = gsap.fromTo(el, { opacity: 0, y: config.y }, {
      opacity: 1,
      y: 0,
      duration: config.duration,
      ease: config.ease,
      delay: config.delay ?? 0,
      scrollTrigger: {
        trigger: el,
        start: 'top 85%',
        once: true,
        ...config.scrollTrigger,
      },
    });

    return () => {
      animation.scrollTrigger?.kill();
      animation.kill();
    };
  }, [targetRef, options]);
}
