import { useEffect, useRef, useState } from 'react';

export default function ExamTimer({ expiresAt, onExpire, enableAlerts = true }) {
  const [remainingSeconds, setRemainingSeconds] = useState(() => {
    if (!expiresAt) return 0;
    return Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
  });
  const expiredFiredRef = useRef(false);
  const urgentAlertedRef = useRef(false);

  useEffect(() => {
    if (!expiresAt) return;
    expiredFiredRef.current = false;
    urgentAlertedRef.current = false;

    const tick = () => {
      const diff = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
      setRemainingSeconds(diff);
      if (enableAlerts && diff > 0 && diff <= 120 && !urgentAlertedRef.current) {
        urgentAlertedRef.current = true;
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) {
            const ctx = new AudioCtx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = 660;
            gain.gain.value = 0.06;
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.18);
          }
        } catch {
          // AudioContext may be blocked if user has not interacted yet
        }
      }
      if (diff === 0 && !expiredFiredRef.current) {
        expiredFiredRef.current = true;
        if (onExpire) onExpire();
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [expiresAt, onExpire, enableAlerts]);

  const mins = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
  const secs = String(remainingSeconds % 60).padStart(2, '0');
  const isUrgent = enableAlerts && remainingSeconds <= 120;

  return (
    <div className={`exam-timer ${isUrgent ? 'timer-urgent' : ''}`}>
      <span>Time Left:</span>
      <strong>
        {mins}:{secs}
      </strong>
    </div>
  );
}
