export type InputProps = Omit<React.ComponentProps<"input">, "size" | "ref">;

export type InputFieldProps = InputProps & {
  label?: React.ReactNode;
  addOnPrefix?: string;
  addOnSuffix?: React.ReactNode;
};
