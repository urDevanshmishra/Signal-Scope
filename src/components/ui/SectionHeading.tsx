interface SectionHeadingProps {
  kicker?: string;
  title: string;
  as?: 'h1' | 'h2' | 'h3';
}

export function SectionHeading({ kicker, title, as: HeadingTag = 'h2' }: SectionHeadingProps) {
  return (
    <div>
      {kicker ? <p className="section-kicker">{kicker}</p> : null}
      <HeadingTag className="section-title">{title}</HeadingTag>
    </div>
  );
}
