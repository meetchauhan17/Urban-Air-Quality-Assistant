import React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: "div" | "section" | "article" | "aside";
  padding?: "sm" | "md" | "lg";
}

const padMap = {
  sm: "p-4",
  md: "p-6",
  lg: "p-8",
};

export function Card({
  as: Tag = "div",
  padding = "md",
  className = "",
  children,
  ...props
}: CardProps) {
  return (
    <Tag
      className={`print-card rounded-card border border-rule bg-surface shadow-sm ${padMap[padding]} ${className}`}
      {...props}
    >
      {children}
    </Tag>
  );
}
