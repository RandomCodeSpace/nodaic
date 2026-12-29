import { useEffect, useLayoutEffect as useEffectBeforePaint } from 'react';

/** React 18 warns about `useLayoutEffect` on the server, where no effect runs. */
export const useLayoutEffect = typeof document === 'undefined' ? useEffect : useEffectBeforePaint;
