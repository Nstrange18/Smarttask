import { Toaster as Sonner } from "sonner";
import useTheme from "../../hooks/useTheme.js";

export default function Toaster() {
  const { theme } = useTheme();
  return (
    <Sonner theme={theme} position="bottom-right" richColors closeButton duration={4500}
      visibleToasts={3} toastOptions={{ className: "st-toast" }} />
  );
}
