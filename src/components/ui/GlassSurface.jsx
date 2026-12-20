export function GlassFinish({ interactive = false }) {
  return <span className="glass-finish" data-liquid-interactive={interactive ? '' : undefined} aria-hidden="true" />;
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
    <button {...props} type={type} className={`glass-control ${className}`}>
      <GlassFinish interactive />
      {children}
    </button>
  );
}
