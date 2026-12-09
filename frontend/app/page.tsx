"use client";
// Location: frontend/app/page.tsx
// Home: the host snaps or picks a bill photo. We compress it, upload it, and
// the backend's AI reads it. Then we go to the edit screen.
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { PageShell } from "@/components/PageShell";
import { Spinner } from "@/components/Spinner";
import { useToast } from "@/components/Toast";
import { ApiError, api } from "@/lib/api";
import { compressImage } from "@/lib/image";
import { storage } from "@/lib/storage";

const READING_MESSAGES = ["Uploading your bill…", "Reading the items…", "Checking the maths…", "Almost there…"];

export default function HomePage() {
  const router = useRouter();
  const toast = useToast();
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [manualBusy, setManualBusy] = useState(false);
  const [messageIndex, setMessageIndex] = useState(0);

  // Rotate the loading message so a 5-10 s AI call feels alive.
  useEffect(() => {
    if (!busy) return;
    setMessageIndex(0);
    const t = setInterval(() => setMessageIndex((i) => Math.min(i + 1, READING_MESSAGES.length - 1)), 2500);
    return () => clearInterval(t);
  }, [busy]);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const { blob, filename } = await compressImage(file);
      const { hostToken, bill, parseError } = await api.uploadBill(blob, filename);
      storage.setHostTokenForBill(bill.id, hostToken);
      if (parseError) toast(`${parseError}. You can add the items yourself.`, "error");
      router.push(`/bill/${bill.id}/edit`);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : "Upload failed, please try again", "error");
      setBusy(false);
    }
  }

  async function startManual() {
    setManualBusy(true);
    try {
      const { hostToken, bill } = await api.createManualBill();
      storage.setHostTokenForBill(bill.id, hostToken);
      router.push(`/bill/${bill.id}/edit`);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : "Something went wrong", "error");
      setManualBusy(false);
    }
  }

  return (
    <PageShell wide>
      <section className="grid gap-8 pt-10 sm:pt-16 md:grid-cols-[1.15fr_1fr] md:items-center md:gap-12 md:pt-20">
        <div>
          <h1 className="max-w-xl text-[clamp(2.6rem,6vw,4.5rem)] leading-[1.04] font-semibold tracking-[-0.055em]">
            Split the bill <span className="text-accent">by what you ate.</span>
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-muted sm:text-lg">
            Scan a receipt, invite friends, and let everyone claim their items.
          </p>
          <p className="mt-5 text-sm text-muted">
            Joining a friend?{" "}
            <Link href="/join" className="font-semibold text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-accent">
              Join with a code
            </Link>
          </p>
        </div>

        <div className="card min-w-0 p-4 shadow-sm sm:p-6">
          <AnimatePresence mode="wait">
            {busy ? (
              <motion.div
                key="busy"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                role="status"
                className="flex min-h-64 flex-col items-center justify-center gap-3 p-4 text-center"
              >
                <Spinner className="h-7 w-7 text-accent" />
                <AnimatePresence mode="wait">
                  <motion.p
                    key={messageIndex}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="mt-1 font-semibold"
                  >
                    {READING_MESSAGES[messageIndex]}
                  </motion.p>
                </AnimatePresence>
                <p className="text-sm text-muted">Keep this page open while we scan the receipt.</p>
              </motion.div>
            ) : (
              <motion.div key="actions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-2.5">
                <div className="mb-4">
                  <h2 className="text-xl font-semibold tracking-tight">Start a split</h2>
                  <p className="mt-1 text-sm text-muted">Add your receipt or enter the items yourself.</p>
                </div>
                {/* capture="environment" opens the back camera directly on phones */}
                <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => handleFile(e.target.files?.[0])} />
                <input ref={galleryInput} type="file" accept="image/*" hidden onChange={(e) => handleFile(e.target.files?.[0])} />

                <Button full onClick={() => cameraInput.current?.click()} className="min-h-14">
                  <Icon name="camera" />
                  Take a photo
                </Button>
                <Button full variant="secondary" onClick={() => galleryInput.current?.click()}>
                  <Icon name="image" className="h-5 w-5 text-muted" />
                  Choose a photo
                </Button>
                <Button full variant="ghost" loading={manualBusy} onClick={startManual}>
                  {!manualBusy && <Icon name="pencil" className="h-4 w-4" />}
                  Type the items instead
                </Button>

              </motion.div>
            )}
        </AnimatePresence>
        </div>
      </section>
    </PageShell>
  );
}
