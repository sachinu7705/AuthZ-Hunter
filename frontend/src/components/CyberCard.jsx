export default function CyberCard({
  title,
  icon: Icon,
  children,
  className = "",
}) {
  return (
    <section className={`cyber-card ${className}`}>
      {title && (
        <div className="card-heading">
          {Icon && <Icon size={19} />}
          <h3>{title}</h3>
        </div>
      )}

      {children}
    </section>
  );
}
