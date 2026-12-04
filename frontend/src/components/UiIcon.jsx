export default function UiIcon({ icon, className = '', size, alt = '' }) {
  return (
    <img
      src={`/icons/ui/${icon}.${'png'}`}
      className={`ui-png-icon${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      alt={alt}
      aria-hidden={alt ? undefined : 'true'}
      draggable="false"
    />
  )
}
