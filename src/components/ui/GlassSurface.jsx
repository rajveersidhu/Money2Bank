import { createContext, lazy, Suspense, useContext } from 'react';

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
  return (
    <span className="glass-finish" data-glass-host="" data-glass-skip="" aria-hidden="true">
      <Suspense fallback={null}>
        <GlassLayer
          key={dark ? 'dark' : 'light'}
          material="clear"
          tint={0}
          blur={0}
          backdrop=".app-shell"
          except=".glass-panel, .glass-control"
          optics={optics}
          swell={interactive}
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
