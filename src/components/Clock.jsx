import { useEffect, useState } from "react";

export default function Clock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // اليوم والتاريخ بالعربي مع أرقام إنجليزية
  const date = now.toLocaleDateString("ar-KW-u-nu-latn-ca-gregory", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const [time, period] = now
    .toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
    .split(/\s/);

  return (
    <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-2  px-4 py-2 ">
      <span className="font-bold text-gray-600/95">{date}</span>
      <button className="relative inline-flex cursor-pointer items-center justify-center overflow-hidden whitespace-nowrap rounded-full bg-gradient-to-r from-[#19c8f5] to-[#3b82f6] px-6 py-2 text-lg font-bold tabular-nums text-white shadow-md shadow-sky-500/30 hover:bg-none hover:bg-blue-800 after:pointer-events-none after:absolute after:inset-0 after:bg-white after:opacity-0 after:content-[''] hover:after:animate-[flash_0.4s_ease-out]">
        {period} {time}
      </button>
    </div>
  );
}
