export type InputProps = Omit<JSX.IntrinsicElements["input"], "size" | "ref">;

export type InputFieldProps = InputProps & {
  label?: React.ReactNode;
  addOnSuffix?: React.ReactNode;
};
