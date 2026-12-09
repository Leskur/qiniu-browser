import { useEffect, useRef, useState } from "react";
import { toast } from "./toast";

/**
 * Copy text to the clipboard and track the active target id for transient inline Check feedback.
 */
export function useCopyFeedback(durationMs = 2000) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const copy = async (id: string, text: string, errorMessage = "复制失败，请重试"): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopiedId(null), durationMs);
      return true;
    } catch {
      toast.error(errorMessage);
      return false;
    }
  };

  return { copiedId, copy };
}
