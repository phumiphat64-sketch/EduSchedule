"use client";

import { Copy, Link2, MoreHorizontal, Plus, Share2 } from "lucide-react";
import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { PlanSummary } from "@/lib/workspace";
import { cn } from "@/lib/utils";

type Props = {
  universityShort: string;
  termLabel: string;
  plans: PlanSummary[];
  activeId: string;
  busy: boolean;
  /** The active tab is the in-browser แผนตัวอย่าง: nothing to rename, delete, copy or share. */
  sampleActive: boolean;
  /** Whether the active plan may be deleted (the student always keeps at least one plan). */
  canDelete: boolean;
  onSelect: (planId: string) => void;
  onCreate: () => void;
  onDuplicate: () => void;
  onRename: (name: string) => Promise<string | null>;
  onDelete: () => Promise<string | null>;
  onShare: () => Promise<string | null>;
  onUnshare: () => Promise<void>;
};

export function PlanRail(props: Props) {
  const { plans, activeId, onSelect } = props;
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const active = plans.find((p) => p.id === activeId) ?? plans[0];
  const [dialog, setDialog] = useState<"rename" | "delete" | "share" | null>(null);

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const next = e.key === "Home" ? 0 : e.key === "End" ? plans.length - 1 : (index + step + plans.length) % plans.length;
    onSelect(plans[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <header className="flex h-14 shrink-0 items-stretch gap-3 bg-navy pr-3 text-white [padding-left:max(1rem,env(safe-area-inset-left))] lg:gap-6 lg:pr-6">
      <div className="flex shrink-0 flex-col justify-center leading-tight">
        <span className="text-[17px] font-bold">EduSchedule</span>
        <span className="text-xs text-white/70 max-sm:hidden">
          {props.universityShort} · {props.termLabel}
        </span>
      </div>

      <div className="relative flex min-w-0 flex-1 items-end gap-1 overflow-x-auto [scrollbar-width:none]" role="tablist" aria-label="แผนตารางเรียน">
        {plans.map((p, i) => (
          <button
            key={p.id}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`plan-tab-${p.id}`}
            aria-selected={p.id === active.id}
            aria-controls="plan-panel"
            tabIndex={p.id === active.id ? 0 : -1}
            onClick={() => onSelect(p.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              "h-11 shrink-0 rounded-t-[4px] px-4 font-semibold whitespace-nowrap transition-colors duration-150",
              p.id === active.id ? "bg-paper text-navy" : "text-white/75 hover:bg-white/10 hover:text-white",
            )}
          >
            <span className="inline-block max-w-[13rem] truncate align-bottom" title={p.name}>{p.name}</span>
            {p.shareToken && <Link2 className="ml-1.5 inline size-3.5 opacity-70" aria-label="แชร์อยู่" />}
          </button>
        ))}
        <button
          type="button"
          onClick={props.onCreate}
          disabled={props.busy}
          className="mb-1.5 flex h-9 shrink-0 items-center gap-1 rounded-[4px] px-2.5 text-sm text-white/80 hover:bg-white/10 disabled:opacity-50"
        >
          <Plus className="size-4" aria-hidden />
          <span className="max-sm:sr-only">แผนใหม่</span>
        </button>
      </div>

      {!props.sampleActive && (
        <div className="flex shrink-0 items-center gap-1.5">
          <DropdownMenu>
            <DropdownMenuTrigger
              className="flex size-10 items-center justify-center rounded-[4px] hover:bg-white/10"
              aria-label={`ตัวเลือกของ${active.name}`}
            >
              <MoreHorizontal className="size-5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-48">
              <DropdownMenuItem onClick={() => setDialog("rename")}>เปลี่ยนชื่อแผน</DropdownMenuItem>
              <DropdownMenuItem onClick={props.onDuplicate}>ทำสำเนาเป็นแผนใหม่</DropdownMenuItem>
              <DropdownMenuSeparator className="my-2" />
              <DropdownMenuItem onClick={() => setDialog("delete")} disabled={!props.canDelete}>
                ลบแผนนี้…
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <button
            type="button"
            onClick={() => setDialog("share")}
            className="press flex h-10 items-center gap-2 rounded-[4px] bg-white px-3 font-semibold text-navy hover:bg-navy-soft"
          >
            <Share2 className="size-4" aria-hidden />
            <span className="max-sm:sr-only">แชร์ลิงก์</span>
          </button>
        </div>
      )}

      <RenameDialog open={dialog === "rename"} name={active.name} onClose={() => setDialog(null)} onRename={props.onRename} />
      <DeleteDialog open={dialog === "delete"} name={active.name} onClose={() => setDialog(null)} onDelete={props.onDelete} />
      <ShareDialog
        open={dialog === "share"}
        plan={active}
        onClose={() => setDialog(null)}
        onShare={props.onShare}
        onUnshare={props.onUnshare}
      />
    </header>
  );
}

function RenameDialog({ open, name, onClose, onRename }: { open: boolean; name: string; onClose: () => void; onRename: (n: string) => Promise<string | null> }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setPending(true);
            const err = await onRename(String(new FormData(e.currentTarget).get("name") ?? ""));
            setPending(false);
            setError(err);
            if (!err) onClose();
          }}
          className="space-y-4"
        >
          <DialogHeader>
            <DialogTitle>เปลี่ยนชื่อแผน</DialogTitle>
          </DialogHeader>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">ชื่อแผน</span>
            <input name="name" defaultValue={name} maxLength={40} required autoFocus className="h-11 w-full rounded-[4px] border border-input bg-sheet px-3" aria-invalid={!!error} aria-describedby={error ? "rename-err" : undefined} />
            {error && <span id="rename-err" className="block text-sm text-stamp">{error}</span>}
          </label>
          <DialogFooter>
            <button type="button" onClick={onClose} className="min-h-10 rounded-[4px] border border-input px-4">ยกเลิก</button>
            <button type="submit" disabled={pending} className="press min-h-10 rounded-[4px] bg-navy px-4 font-semibold text-white disabled:opacity-60">
              {pending ? "กำลังบันทึก…" : "บันทึกชื่อ"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({ open, name, onClose, onDelete }: { open: boolean; name: string; onClose: () => void; onDelete: () => Promise<string | null> }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>ลบ{name}?</DialogTitle>
          <DialogDescription>วิชาที่เลือกไว้ในแผนนี้จะหายไป และลิงก์แชร์ของแผนนี้จะใช้ไม่ได้อีก รายวิชาในภาคเรียนยังอยู่ครบ</DialogDescription>
        </DialogHeader>
        {error && <p className="text-sm text-stamp" role="alert">{error}</p>}
        <DialogFooter>
          <button type="button" onClick={onClose} className="min-h-10 rounded-[4px] border border-input px-4">ยกเลิก</button>
          <button
            type="button"
            disabled={pending}
            onClick={async () => {
              setPending(true);
              const err = await onDelete();
              setPending(false);
              setError(err);
              if (!err) onClose();
            }}
            className="press min-h-10 rounded-[4px] bg-ink px-4 font-semibold text-white disabled:opacity-60"
          >
            {pending ? "กำลังลบ…" : "ลบแผน"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ShareDialog({
  open,
  plan,
  onClose,
  onShare,
  onUnshare,
}: {
  open: boolean;
  plan: PlanSummary;
  onClose: () => void;
  onShare: () => Promise<string | null>;
  onUnshare: () => Promise<void>;
}) {
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = plan.shareToken && typeof window !== "undefined" ? `${window.location.origin}/s/${plan.shareToken}` : null;
  const text = `ตารางเรียน ${plan.name} ของฉัน`;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { setCopied(false); onClose(); } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>แชร์{plan.name}ให้เพื่อน</DialogTitle>
          <DialogDescription>
            ใครมีลิงก์ก็ดูตารางเรียนและวันสอบของแผนนี้ได้ แต่แก้ไขไม่ได้ เหมาะกับการนัดลงเรียนด้วยกัน
          </DialogDescription>
        </DialogHeader>

        {url ? (
          <div className="space-y-3">
            <div className="flex gap-2">
              <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="ลิงก์แชร์" className="tabular h-11 min-w-0 flex-1 rounded-[4px] border border-input bg-paper px-3 text-sm" />
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                }}
                className="press flex min-h-11 items-center gap-1.5 rounded-[4px] bg-navy px-3 font-semibold text-white"
              >
                <Copy className="size-4" aria-hidden />
                {copied ? "คัดลอกแล้ว" : "คัดลอก"}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={`https://line.me/R/msg/text/?${encodeURIComponent(`${text}\n${url}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="press flex min-h-11 items-center rounded-[4px] border border-input px-3 font-semibold hover:border-navy"
              >
                ส่งทาง LINE
              </a>
              {typeof navigator !== "undefined" && "share" in navigator && (
                <button
                  type="button"
                  onClick={() => navigator.share({ title: text, url }).catch(() => {})}
                  className="press flex min-h-11 items-center rounded-[4px] border border-input px-3 font-semibold hover:border-navy"
                >
                  แชร์ผ่านแอปอื่น…
                </button>
              )}
            </div>
            <div className="border-t border-rule pt-4">
              <button
                type="button"
                disabled={pending}
                onClick={async () => {
                  setPending(true);
                  await onUnshare();
                  setPending(false);
                }}
                className="text-sm font-semibold text-ink-soft underline underline-offset-4 hover:text-ink disabled:opacity-60"
              >
                ปิดลิงก์แชร์ (ลิงก์เดิมจะเปิดไม่ได้อีก)
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {error && <p className="text-sm text-stamp" role="alert">{error}</p>}
            <button
              type="button"
              disabled={pending}
              onClick={async () => {
                setPending(true);
                setError(await onShare());
                setPending(false);
              }}
              className="press min-h-11 rounded-[4px] bg-navy px-4 font-semibold text-white disabled:opacity-60"
            >
              {pending ? "กำลังสร้างลิงก์…" : "สร้างลิงก์แชร์"}
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
