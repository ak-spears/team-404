interface ServiceCardProps {
  title: string;
  blurb: string;
  price: string;
  unit: string;
  href: string;
  cta: string;
  featured?: boolean;
  /** Out of stock: rendered as a plain block (not a link) with a badge and the staff note. */
  outOfStock?: boolean;
  stockNote?: string | null;
}

/** One price-list entry, rendered as a fully clickable card. `featured` spans the whole grid row. */
export function ServiceCard({
  title,
  blurb,
  price,
  unit,
  href,
  cta,
  featured,
  outOfStock,
  stockNote,
}: ServiceCardProps) {
  const className = [
    'service-card',
    featured && 'service-card--featured',
    outOfStock && 'service-card--out',
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      <div className="service-head">
        <h3>{title}</h3>
        <p className="service-price">
          <strong>{price}</strong> <span>{unit}</span>
        </p>
      </div>
      <p className="service-blurb">{blurb}</p>
      {outOfStock ? (
        <p className="service-stock">
          <span className="stock-badge">Out of stock</span>
          {stockNote && <span className="service-stock-note">{stockNote}</span>}
        </p>
      ) : (
        <span className="service-cta">
          {cta} <span aria-hidden>&rarr;</span>
        </span>
      )}
    </>
  );

  return outOfStock ? (
    <div className={className} aria-disabled="true">
      {content}
    </div>
  ) : (
    <a href={href} className={className}>
      {content}
    </a>
  );
}
