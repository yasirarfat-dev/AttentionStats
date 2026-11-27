import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useAppearance } from './theme';

const MotionContext = createContext(false);

export function MotionProvider({ children }: { children: ReactNode }) {
  const { motion } = useAppearance();
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    let subscribed = true;
    let changed = false;
    const listener = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      value => {
        changed = true;
        setReduceMotion(value);
      },
    );
    AccessibilityInfo.isReduceMotionEnabled()
      .then(value => {
        if (subscribed && !changed) setReduceMotion(value);
      })
      .catch(() => {});
    return () => {
      subscribed = false;
      listener.remove();
    };
  }, []);
  return (
    <MotionContext.Provider value={motion && !reduceMotion}>
      {children}
    </MotionContext.Provider>
  );
}

export function useMotion() {
  return useContext(MotionContext);
}
