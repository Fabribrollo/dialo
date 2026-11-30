import './bento.css';

const template = (columns) => typeof columns === 'number' ? `repeat(${columns}, minmax(0, 1fr))` : columns;

export function BentoGrid({ as: Tag = 'div', columns = 2, min, className = '', style, children, ...props }) {
  const vars = min ? { '--bento-min': min } : { '--bento-cols': template(columns) };
  return <Tag className={`bento ${min ? 'bento-fill' : ''} ${className}`} style={{ ...vars, ...style }} {...props}>{children}</Tag>;
}

export function BentoStack({ className = '', children, ...props }) {
  return <div className={`bento-stack ${className}`} {...props}>{children}</div>;
}

export function BentoCard({ as: Tag = 'section', span, rowSpan, surface = true, className = '', children, ...props }) {
  const classes = ['bento-card', surface && 'set-card', span === 'full' ? 'bento-full' : span > 1 && `bento-span-${span}`, rowSpan > 1 && `bento-row-${rowSpan}`, className].filter(Boolean).join(' ');
  return <Tag className={classes} {...props}>{children}</Tag>;
}

export default BentoGrid;
