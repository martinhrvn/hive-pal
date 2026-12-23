import { type ReactNode, useState } from 'react';

/** Extra form fields, collapsed behind a text button until they're needed. */
export const OptionalFields = ({
  label,
  defaultOpen,
  children,
}: {
  readonly label: string;
  /** Start expanded, e.g. when a field already has a value. */
  readonly defaultOpen: boolean;
  readonly children: ReactNode;
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  if (!isOpen) {
    return (
      <button
        type="button"
        className="rounded-md text-xs text-muted-foreground underline hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        onClick={() => setIsOpen(true)}
      >
        {label}
      </button>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 rounded-md border p-3 sm:grid-cols-2">
      {children}
    </div>
  );
};
