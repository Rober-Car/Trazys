interface LogoProps {
  tamano?: "pequeno" | "mediano" | "grande";
  decorativo?: boolean;
}

export function Logo({ tamano = "mediano", decorativo = false }: LogoProps) {
  return (
    <img
      className={`logo logo--${tamano}`}
      src="/branding/trazys-symbol.svg"
      alt={decorativo ? "" : "Trazys"}
      width={64}
      height={64}
      draggable={false}
    />
  );
}
