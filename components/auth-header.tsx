// Cabecera compartida de las tarjetas de acceso (login, recuperación de contraseña).
export function AuthHeader() {
  return (
    <div className="auth-header">
      <div className="mark"></div>
      <h2 className="neon-cyan">ARCADE VAULT</h2>
      <div
        className="mono"
        style={{
          fontSize: 11,
          color: "var(--ink-faint)",
          letterSpacing: "0.16em",
          marginTop: 6,
        }}
      >
        ACCESO AL SISTEMA · v2.6
      </div>
    </div>
  );
}
