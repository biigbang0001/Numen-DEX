function NumenLogo({
  size = 32,
  className = "",
  alt = "NUMN",
}) {
  return (
    <img
      src="/tokens/numn.png"
      alt={alt}
      className={`numen-logo-image ${className}`.trim()}
      width={size}
      height={size}
      draggable="false"
    />
  );
}

export default NumenLogo;
