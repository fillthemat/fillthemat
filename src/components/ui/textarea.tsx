import type * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { controlClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const textareaVariants = cva("h-auto min-h-20 resize-y py-2 md:h-auto", {
  variants: {
    variant: {
      default: "",
      // Grows with its text so owners can read what they wrote without scrolling inside the box.
      autosize: "field-sizing-content max-h-96",
    },
  },
  defaultVariants: { variant: "default" },
});

function Textarea({
  className,
  variant,
  ...props
}: React.ComponentProps<"textarea"> & VariantProps<typeof textareaVariants>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(controlClass, textareaVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Textarea };
