type BrandProps = {
  compact?: boolean;
  dark?: boolean;
};

export default function Brand({ compact = false, dark = false }: BrandProps) {
  return (
    <span className={`real-brand ${compact ? "compact" : ""} ${dark ? "on-dark" : ""}`}>
      <img src="/indiroute-wordmark.png" alt="IndiRoute" />
    </span>
  );
}
