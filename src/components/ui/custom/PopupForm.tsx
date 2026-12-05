import { ReactNode } from "react";
import { X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

type PopupFormProps = {
  title?: string;
  trigger: ReactNode;
  children: ReactNode;
  isOpen: boolean;
  setIsOpen: (value: boolean) => void;
  footer?: ReactNode;
  dialogClassName?: string;
  contentClassName?: string;
};

export default function PopupForm({
  title = "نموذج",
  trigger,
  children,
  isOpen,
  setIsOpen,
  footer,
  dialogClassName,
  contentClassName,
}: PopupFormProps) {
  return (
    <>
      {/* الزر المحفز */}
      <div
        onClick={() => setIsOpen(true)}
        className="inline-block cursor-pointer"
      >
        {trigger}
      </div>

      <AnimatePresence>
        {isOpen && (
          <>
            {/* الخلفية */}
            <motion.div
              className="fixed inset-0 bg-black/50 z-50"
              onClick={() => setIsOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />

            {/* محتوى البوب أب */}
            <motion.div
              className="fixed inset-0 z-50 flex items-center justify-center px-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <motion.div
                className={cn(
                  "relative flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-2xl bg-gradient-to-bl from-primary-50 to-background shadow-xl",
                  "max-w-lg",
                  dialogClassName,
                )}
                initial={{ scale: 0.9, y: 40, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.9, y: 40, opacity: 0 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex shrink-0 flex-row items-center justify-between border-b border-border/60 px-5 py-4 sm:px-6">
                  <h2 className="text-xl font-semibold text-foreground">
                    {title}
                  </h2>
                  <button
                    onClick={() => setIsOpen(false)}
                    className="text-gray-400 hover:text-red-500 transition"
                    aria-label="إغلاق"
                  >
                    <X size={24} />
                  </button>
                </div>

                {/* المحتوى */}
                <div className={cn("min-h-0 flex-1 space-y-4 overflow-y-auto p-5 sm:p-6", contentClassName)}>
                  {children}
                </div>
                {footer && (
                  <div className="shrink-0 border-t border-border/60 bg-background/80 px-5 py-3 backdrop-blur sm:px-6">
                    {footer}
                  </div>
                )}
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
