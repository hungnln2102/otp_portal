import React, { useState } from "react";
import { KeyRound, Lock, Eye, EyeOff, ArrowRight, AlertCircle } from "lucide-react";

interface SellerKeyGateProps {
  verifying: boolean;
  error: string | null;
  onVerify: (key: string) => Promise<boolean>;
}

export const SellerKeyGate: React.FC<SellerKeyGateProps> = ({
  verifying,
  error,
  onVerify,
}) => {
  const [keyInput, setKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifying) return;
    await onVerify(keyInput);
  };

  return (
    <main className="flex-1 min-h-0 w-full max-w-7xl mx-auto px-3 sm:px-6 py-4 relative z-10 flex items-center justify-center overflow-auto">
      <section
        className="w-full max-w-md rounded-[24px] border border-[var(--line)] backdrop-blur-2xl p-6 sm:p-7 relative"
        style={{
          background: "var(--panel)",
          boxShadow: "0 20px 60px rgba(0, 0, 0, 0.7), 0 0 35px var(--glow)",
        }}
      >
        <div className="flex flex-col items-center text-center">
          <div
            className="w-12 h-12 rounded-2xl border border-[var(--line)] flex items-center justify-center mb-4"
            style={{
              background: "var(--btn)",
              color: "var(--btn-ink)",
              boxShadow: "0 6px 20px var(--glow)",
            }}
          >
            <Lock className="w-5 h-5" />
          </div>

          <span
            className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border border-[var(--line)] mb-2"
            style={{ background: "rgba(255,255,255,0.06)", color: "var(--accent)" }}
          >
            Khu vực dành riêng cho CTV
          </span>

          <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[var(--ink)]">
            Xác Minh Truy Cập Bảng Giá CTV
          </h1>
          <p className="text-xs text-[var(--soft)] mt-1.5 leading-relaxed">
            Vui lòng nhập mã xác minh để mở khóa và xem bảng giá dành cho Cộng Tác Viên.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label
              htmlFor="seller-access-key-input"
              className="block text-[11px] font-bold text-[var(--soft)] uppercase tracking-wider mb-1.5"
            >
              Mã xác minh (Key)
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[var(--accent)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="seller-access-key-input"
                type={showKey ? "text" : "password"}
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="Nhập key xác minh..."
                autoFocus
                autoComplete="off"
                disabled={verifying}
                className="w-full pl-10 pr-10 py-2.5 rounded-xl text-sm font-semibold bg-black/50 border border-[var(--line)] text-[var(--ink)] placeholder:text-[var(--soft)] placeholder:opacity-55 focus:outline-none focus:border-[var(--accent)] transition-colors disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? "Ẩn mã xác minh" : "Hiện mã xác minh"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--soft)] hover:text-[var(--ink)] p-1 transition-colors"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 px-3 py-2 rounded-xl border border-rose-500/40 bg-rose-950/50 text-rose-200 text-xs font-semibold"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={verifying || !keyInput.trim()}
            className="w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            style={{
              background: "var(--btn)",
              color: "var(--btn-ink)",
              boxShadow: "0 6px 20px var(--glow)",
            }}
          >
            {verifying ? (
              <>
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                <span>Đang xác minh...</span>
              </>
            ) : (
              <>
                <span>Xác Minh &amp; Xem Bảng Giá</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </section>
    </main>
  );
};
