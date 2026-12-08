import Icon from './Icon.jsx';

export default function CommunityDisclosure({ label, accessibleLabel, children, className = '', icon = 'chevron' }) {
  return (
    <details className={'community-disclosure ' + className}>
      <summary aria-label={accessibleLabel}>
        {label && <span>{label}</span>}
        <Icon name={icon} size={18} />
      </summary>
      <div className="community-disclosure-content">{children}</div>
    </details>
  );
}
