import { useEffect, useState } from 'react';
import { clampIndex } from '../../domain/alert-level';

const REDUCE = '(prefers-reduced-motion: reduce)';

function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia(REDUCE).matches;
}

/**
 * Moves through `length` items every `intervalMs`, unless the person paused
 * it, is pointing at or focused inside it (`hold`), asked for less motion,
 * or there is nothing to move to (WCAG 2.2.2).
 */
export function useRotation(length: number, intervalMs: number) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, hold] = useState(false);
  const [manual, setManual] = useState(false);
  const [reduce, setReduce] = useState(reducedMotion);

  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const query = matchMedia(REDUCE);
    const onChange = () => setReduce(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const moving = length > 1 && !paused && !held && !reduce;
  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(() => {
      setManual(false);
      setIndex((current) => clampIndex(current + 1, length));
    }, intervalMs);
    return () => clearInterval(timer);
  }, [moving, length, intervalMs]);

  return {
    index: clampIndex(index, length),
    paused,
    /** The person can pause only when it would move by itself. */
    canPause: length > 1 && !reduce,
    setPaused,
    hold,
    /** True after the person moved it: the change is announced. */
    manual,
    go(delta: 1 | -1) {
      setManual(true);
      setIndex((current) => clampIndex(clampIndex(current, length) + delta, length));
    },
  };
}
