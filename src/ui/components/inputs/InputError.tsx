import { Info } from "@/ui/components/display";

type InputErrorProps = {
  message: string;
  id?: string;
};

export function InputError({ message, id }: InputErrorProps) {
  return (
    <p id={id} role="alert" className="text-destructive-text mt-2 flex items-start gap-2 text-sm">
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}
