import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';

import { getActiveLenis } from '../animations/gsapSetup';
import './ShowcaseMode.css';

const SHOWCASE_CONFIG = {
  duration: 90000,
  sectionPause: 1500,
  startDelay: 1000,
};

const SECTION_IDS = ['home', 'about', 'education', 'experience', 'skills', 'projects', 'certificates', 'resume', 'contact'];

function getScrollTop() {
  return window.scrollY || document.documentElement.scrollTop || 0;
}

function getSectionStops() {
  const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 0);
  const stops = SECTION_IDS
    .map((id) => document.getElementById(id))
    .filter(Boolean)
    .map((section) => Math.min(maxScroll, Math.max(0, section.getBoundingClientRect().top + getScrollTop())))
    .concat(maxScroll)
    .sort((a, b) => a - b);

  return stops.filter((stop, index) => index === 0 || stop - stops[index - 1] > 2);
}

function buildSchedule(stops) {
  const segmentCount = Math.max(stops.length - 1, 1);
  const pauseCount = Math.max(segmentCount - 1, 0);
  const activeDuration = Math.max(1000, SHOWCASE_CONFIG.duration - pauseCount * SHOWCASE_CONFIG.sectionPause);
  const totalDistance = Math.max(stops[stops.length - 1] - stops[0], 1);
  const schedule = [];
  let elapsed = 0;

  for (let index = 0; index < segmentCount; index += 1) {
    const distance = Math.max(stops[index + 1] - stops[index], 0);
    const segmentDuration = activeDuration * (distance / totalDistance);
    schedule.push({ type: 'scroll', start: elapsed, duration: segmentDuration, from: stops[index], to: stops[index + 1] });
    elapsed += segmentDuration;

    if (index < segmentCount - 1) {
      schedule.push({ type: 'pause', start: elapsed, duration: SHOWCASE_CONFIG.sectionPause, position: stops[index + 1] });
      elapsed += SHOWCASE_CONFIG.sectionPause;
    }
  }

  return { schedule, totalDuration: elapsed };
}

export default function ShowcaseMode() {
  const [state, setState] = useState('idle');
  const stateRef = useRef('idle');
  const timeoutRef = useRef(null);
  const scheduleRef = useRef(null);
  const elapsedRef = useRef(0);
  const lastTickRef = useRef(null);
  const stopRef = useRef(null);
  const togglePauseRef = useRef(null);

  const updateState = (nextState) => {
    stateRef.current = nextState;
    setState(nextState);
  };

  const stopShowcase = () => {
    window.clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
    scheduleRef.current = null;
    elapsedRef.current = 0;
    lastTickRef.current = null;
    gsap.ticker.remove(onTick);
    updateState('idle');
  };

  const finishShowcase = () => {
    const lenis = getActiveLenis();
    const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 0);
    if (lenis) lenis.scrollTo(maxScroll, { immediate: true, force: true });
    else window.scrollTo(0, maxScroll);
    gsap.ticker.remove(onTick);
    scheduleRef.current = null;
    lastTickRef.current = null;
    updateState('finished');
  };

  const onTick = (_time, deltaTime) => {
    if (stateRef.current !== 'playing') return;
    const schedule = scheduleRef.current;
    if (!schedule) return;

    elapsedRef.current += Math.min(deltaTime, 50);
    const elapsed = elapsedRef.current;
    const currentStep = schedule.schedule.find((step) => elapsed <= step.start + step.duration) || schedule.schedule.at(-1);
    const stepElapsed = Math.max(0, elapsed - currentStep.start);
    const progress = currentStep.duration ? Math.min(stepElapsed / currentStep.duration, 1) : 1;
    const position = currentStep.type === 'pause'
      ? currentStep.position
      : currentStep.from + (currentStep.to - currentStep.from) * progress;
    const lenis = getActiveLenis();

    if (lenis) lenis.scrollTo(position, { immediate: true, force: true });
    else window.scrollTo(0, position);

    if (elapsed >= schedule.totalDuration) finishShowcase();
  };

  const startShowcase = () => {
    if (stateRef.current === 'playing' || stateRef.current === 'starting') return;
    const stops = getSectionStops();
    if (stops.length < 2) return;

    const lenis = getActiveLenis();
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo(0, 0);

    scheduleRef.current = buildSchedule(stops);
    elapsedRef.current = 0;
    lastTickRef.current = null;
    updateState('starting');
    timeoutRef.current = window.setTimeout(() => {
      timeoutRef.current = null;
      updateState('playing');
      gsap.ticker.add(onTick);
    }, SHOWCASE_CONFIG.startDelay);
  };

  const togglePause = () => {
    if (stateRef.current === 'playing') {
      updateState('paused');
      return;
    }
    if (stateRef.current === 'paused') {
      updateState('playing');
    }
  };

  useEffect(() => {
    stopRef.current = stopShowcase;
    togglePauseRef.current = togglePause;
  });

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') stopRef.current?.();
      if ((event.key === ' ' || event.key.toLowerCase() === 'p') && stateRef.current !== 'idle' && stateRef.current !== 'finished') {
        event.preventDefault();
        togglePauseRef.current?.();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      stopRef.current?.();
    };
  }, []);

  const isActive = state === 'playing' || state === 'paused' || state === 'starting';
  const buttonLabel = state === 'paused' ? 'Resume showcase' : isActive ? 'Pause showcase' : 'Start showcase';

  return (
    <div className={`showcase-mode${isActive ? ' is-active' : ''}`}>
      <button
        type="button"
        className="showcase-mode__button"
        onClick={isActive && state !== 'starting' ? togglePause : startShowcase}
        aria-pressed={isActive}
        aria-label={buttonLabel}
        title={buttonLabel}
      >
        <span aria-hidden="true">{isActive && state !== 'paused' ? '||' : '>'}</span>
      </button>
    </div>
  );
}
