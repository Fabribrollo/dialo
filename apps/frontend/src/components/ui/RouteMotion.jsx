import { useLayoutEffect, useRef } from 'react';

const reducedMotion = '(prefers-reduced-motion: reduce)';

export default function RouteMotion({ motionKey, enabled = true, children }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const container = ref.current;
    if (!enabled || !container || window.matchMedia?.(reducedMotion)?.matches) return;
    const styles = getComputedStyle(container);
    const duration = Number.parseFloat(styles.getPropertyValue('--motion-enter')) || 300;
    const easing = styles.getPropertyValue('--motion-ease').trim() || 'ease-out';
    const animations = Array.from(container.children, element => element.animate?.(
      [{ opacity: .72, translate: '0 6px' }, { opacity: 1, translate: '0 0' }],
      { duration, easing },
    ));
    return () => { animations.forEach(animation => animation?.cancel()); };
  }, [motionKey, enabled]);

  return <div className="route-motion" ref={ref}>{children}</div>;
}
