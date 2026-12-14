"use client";

// 📷🎥 Camera · Record · Gallery (miglife 2026-12-12): take a photo or record a video right
// in the browser (the phone opens its camera) and hand the file on like a picked one.
// On a computer "Camera" / "Record" simply open the file picker.

export function MediaChooser({
  open,
  onClose,
  onFile,
  accept = "image/*",
  allowPhoto = true,
  allowVideo = false,
}: {
  open: boolean;
  onClose: () => void;
  onFile: (f: File | undefined) => void;
  accept?: string;
  allowPhoto?: boolean;
  allowVideo?: boolean;
}) {
  if (!open) return null;
  const tile = (icon: string, label: string, hint: string, bg: string, inputAccept: string, capture: boolean) => (
    <label key={label} className="flex flex-1 cursor-pointer flex-col items-center text-center">
      <span className="flex h-[58px] w-full items-center justify-center rounded-2xl text-[28px]" style={{ background: bg }}>
        {icon}
      </span>
      <span className="mt-1.5 text-[12px] font-extrabold text-[#2B1B12]">{label}</span>
      <span className="text-[10.5px] text-[#8A7A70]">{hint}</span>
      <input
        type="file"
        accept={inputAccept}
        {...(capture ? { capture: "environment" as const } : {})}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          onClose();
          onFile(f);
        }}
      />
    </label>
  );
  return (
    <div className="fixed inset-0 z-[250] flex items-end justify-center bg-black/35 p-3 sm:items-center" onClick={onClose}>
      <div className="w-full max-w-[380px] rounded-[20px] bg-white p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <p className="mb-3 text-[16px] font-black text-[#2B1B12]">Send a photo or video</p>
        <div className="flex gap-2.5">
          {allowPhoto && tile("📷", "Camera", "take a photo", "#FFE7D6", "image/*", true)}
          {allowVideo && tile("🎥", "Record", "record a video", "#FDE2E2", "video/*", true)}
          {tile("🖼", "Gallery", "pick saved", "#E3EEFB", accept, false)}
        </div>
      </div>
    </div>
  );
}
