interface SkeletonProps {
  label: string;
  lines?: number;
}

export function Skeleton({ label, lines = 2 }: SkeletonProps) {
  return (
    <div className="skeleton-stack" role="status" aria-label={label}>
      {Array.from({ length: lines }, (_, index) => (
        <span className="skeleton" aria-hidden="true" key={index} />
      ))}
    </div>
  );
}
