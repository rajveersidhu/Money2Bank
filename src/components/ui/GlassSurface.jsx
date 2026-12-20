import { createContext, lazy, Suspense, useContext, useEffect, useRef } from 'react';

const GlassTheme = createContext(false);
const GlassLayer = lazy(() => import('../../vendor/liquid-glass/glass-layer.tsx'));

const optics = {
  saturation: 0,
  dispersion: 0,
  mirror: 0,
  shadow: 0,
  clearBlur: 0,
  clearBlurEdge: 0.3,
  refraction: 0.75,
  rim: 1.15,
  rimWidth: 0.78,
  caustic: 0.45,
};

export function GlassThemeProvider({ dark, children }) {
  return <GlassTheme value={dark}>{children}</GlassTheme>;
}

export function GlassFinish({ interactive = false }) {
  const dark = useContext(GlassTheme);
  const finishRef = useRef(null);

  useEffect(() => {
    if (!interactive) return;
    const finish = finishRef.current;
    const control = finish.parentElement;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let press = null;

    function move(event) {
      if (event.pointerId !== press?.id) return;
      const x = event.clientX - press.x;
      const y = event.clientY - press.y;
      const distance = Math.hypot(x, y);
      if (distance < 3 && !finish.hasAttribute('data-liquid-dragging')) return;

      const pull = distance / (distance + 24);
      const horizontal = distance ? x / distance : 0;
      const vertical = distance ? y / distance : 0;
      const stretch = pull * 0.19;
      const scaleX = 1 + stretch * (horizontal ** 2 - 0.45 * vertical ** 2);
      const scaleY = 1 + stretch * (vertical ** 2 - 0.45 * horizontal ** 2);

      finish.setAttribute('data-liquid-dragging', '');
      finish.style.transform = `translate(${horizontal * pull * 11}px, ${vertical * pull * 11}px) scale(${scaleX}, ${scaleY})`;
    }

    function release() {
      if (!press) return;
      press = null;
      finish.removeAttribute('data-liquid-dragging');
      finish.style.removeProperty('transform');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', endPress);
      window.removeEventListener('pointercancel', endPress);
      window.removeEventListener('blur', release);
    }

    function endPress(event) {
      if (event.pointerId === press?.id) release();
    }

    function start(event) {
      if (event.button !== 0 || (event.pointerType !== 'mouse' && event.pointerType !== 'pen') ||
          press || reducedMotion.matches || control.matches(':disabled')) return;
      press = { id: event.pointerId, x: event.clientX, y: event.clientY };
      window.addEventListener('pointermove', move, { passive: true });
      window.addEventListener('pointerup', endPress);
      window.addEventListener('pointercancel', endPress);
      window.addEventListener('blur', release);
    }

    control.addEventListener('pointerdown', start);
    reducedMotion.addEventListener('change', release);
    return () => {
      release();
      control.removeEventListener('pointerdown', start);
      reducedMotion.removeEventListener('change', release);
    };
  }, [interactive]);

  return (
    <span
      ref={finishRef}
      className="glass-finish"
      data-glass-host=""
      data-glass-skip=""
      data-liquid-interactive={interactive ? '' : undefined}
      aria-hidden="true"
    >
      <Suspense fallback={null}>
        <GlassLayer
          key={dark ? 'dark' : 'light'}
          material="clear"
          tint={0}
          blur={0}
          backdrop=".app-shell"
          flatBackdrop
          optics={optics}
          swell={interactive}
          deferTouchPress={interactive}
          pull={false}
          trigger={interactive ? '[data-liquid-control]' : undefined}
        />
      </Suspense>
    </span>
  );
}

export function GlassSurface({ as = 'section', className = '', children, ...props }) {
  const Surface = as;
  return (
    <Surface {...props} className={`glass-panel ${className}`}>
      <GlassFinish />
      {children}
    </Surface>
  );
}

export function GlassButton({ type = 'button', className = '', children, ...props }) {
  return (
    <button {...props} type={type} className={`glass-control ${className}`} data-liquid-control="">
      <GlassFinish interactive />
      {children}
    </button>
  );
}
