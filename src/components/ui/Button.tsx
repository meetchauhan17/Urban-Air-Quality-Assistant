import React from "react";

export type ButtonVariant = "primary" | "secondary" | "quiet";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "md" | "sm";
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-ink border border-primary hover:bg-primary-hover disabled:opacity-50",
  secondary:
    "bg-surface text-ink border border-rule hover:bg-ground disabled:opacity-50",
  quiet:
    "bg-transparent text-primary border border-transparent hover:bg-ground underline-offset-4 hover:underline disabled:opacity-50",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      className = "",
      type = "button",
      children,
      ...props
    },
    ref
  ) {
    const sizeClasses =
      size === "sm"
        ? "min-h-[44px] px-3 py-2 text-sm"
        : "min-h-[44px] px-4 py-2.5 text-base";

    return (
      <button
        ref={ref}
        type={type}
        className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors duration-fast focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed ${sizeClasses} ${variantClasses[variant]} ${className}`}
        {...props}
      >
        {children}
      </button>
    );
  }
);
