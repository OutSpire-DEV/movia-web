import { useCallback, useEffect, useRef, useState } from "react";

export function useCaptureFeedback() {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(false);
  const clearTimer = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimer();
    };
  }, [clearTimer]);

  const notify = useCallback(
    (text: string, duration?: number) => {
      if (!mounted.current) return;
      clearTimer();
      setMessage(text);
      if (duration)
        timer.current = setTimeout(() => {
          timer.current = null;
          if (mounted.current) setMessage("");
        }, duration);
    },
    [clearTimer],
  );
  return { message, notify };
}
