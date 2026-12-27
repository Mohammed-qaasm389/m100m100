import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { UserRound, LockKeyhole } from "lucide-react";
import { signIn } from "../services/authService";

// اسم المحل
const SHOP_NAME = "شركة الجميل";

const inputClass = (hasError) =>
  `h-14 sm:h-15! w-full rounded-md! border! pr-4 pl-12 text-right outline-none transition focus:ring-2 ${
    hasError
      ? "border-[#f43f6e]! bg-[#fdf2f5]! focus:ring-[#f43f6e]/20"
      : "border-[#c9d8f5]! bg-[#e8f0fe]! focus:border-[#7ba7ee]! focus:ring-[#7ba7ee]/20"
  }`;

// رسائل الخطأ
const validate = ({ email, password }) => ({
  email: !email.trim()
    ? "البريد الإلكتروني مطلوب"
    : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ? "البريد الإلكتروني غير صحيح"
      : "",
  password: !password ? "كلمة المرور مطلوبة" : "",
});

export default function Login() {
  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  // الحقول اللي المستخدم دخلها وطلع منها
  const [touched, setTouched] = useState({
    email: false,
    password: false,
  });

  const [show, setShow] = useState(false);

  const errors = validate(form);
  const emailError = touched.email ? errors.email : "";
  const passwordError = touched.password ? errors.password : "";

  const login = useMutation({
    mutationFn: signIn,

    onSuccess: () => {
      toast.success("تم تسجيل الدخول بنجاح", {
        position: "top-center",
        autoClose: 4000,
        rtl: true,
      });
    },
  });

  const change = (key) => (e) => {
    setForm((prev) => ({
      ...prev,
      [key]: e.target.value,
    }));
  };

  const blur = (key) => () => {
    setTouched((prev) => ({ ...prev, [key]: true }));
  };

  const submit = (e) => {
    e.preventDefault();
    setTouched({ email: true, password: true });

    if (errors.email || errors.password) return;

    login.mutate(form);
  };

  return (
    <main className="relative flex min-h-dvh w-full items-center justify-center overflow-x-hidden bg-[#f0f1f6] px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="relative z-10 my-auto w-full max-w-5xl">
        <form
          dir="rtl"
          noValidate
          className="w-full space-y-6 rounded-xl bg-white p-5 shadow-lg sm:space-y-7 sm:p-8 lg:p-10"
          onSubmit={submit}>
          {/* العنوان */}
          <div className="flex flex-col items-center gap-3">
            <div dir="ltr" className="flex items-center justify-center gap-2">
              <img
                src="/logo-icon-blue.png"
                alt=""
                className="h-8 w-auto object-contain sm:h-10"
              />
              <p
                dir="rtl"
                className="text-2xl font-bold text-black sm:text-3xl">
                {SHOP_NAME}
              </p>
            </div>

            <h1 className="text-xl font-bold text-gray-600 sm:text-2xl">
              تسجيل دخول
            </h1>
          </div>

          {/* البريد الإلكتروني */}
          <div>
            <div className="relative">
              <UserRound
                size={25}
                strokeWidth={1.7}
                className="absolute top-1/2 left-4 -translate-y-1/2 text-gray-400"
              />

              <input
                type="email"
                aria-label="البريد الإلكتروني"
                aria-invalid={!!emailError}
                aria-describedby={emailError ? "email-error" : undefined}
                placeholder="البريد الإلكتروني"
                autoComplete="email"
                required
                className={inputClass(emailError)}
                value={form.email}
                onChange={change("email")}
                onBlur={blur("email")}
              />
            </div>

            {emailError && (
              <p id="email-error" className="mt-2 text-sm text-[#c81e4a]">
                {emailError}
              </p>
            )}
          </div>

          {/* كلمة المرور */}
          <div>
            <div className="relative">
              <LockKeyhole
                size={23}
                strokeWidth={1.7}
                className="absolute top-1/2 left-4 -translate-y-1/2 text-gray-400"
              />

              <input
                type={show ? "text" : "password"}
                aria-label="كلمة المرور"
                aria-invalid={!!passwordError}
                aria-describedby={passwordError ? "password-error" : undefined}
                placeholder="كلمة المرور"
                autoComplete="current-password"
                required
                className={inputClass(passwordError)}
                value={form.password}
                onChange={change("password")}
                onBlur={blur("password")}
              />
            </div>

            {passwordError && (
              <p id="password-error" className="mt-2 text-sm text-[#c81e4a]">
                {passwordError}
              </p>
            )}
          </div>

          {/* إظهار كلمة المرور */}
          <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-500">
            <input
              type="checkbox"
              checked={show}
              onChange={() => setShow((prev) => !prev)}
              className="cursor-pointer accent-[#5066e8]"
            />
            إظهار كلمة المرور
          </label>

          {/* زر الدخول */}
          <button
            type="submit"
            disabled={login.isPending}
            className="h-14 w-full cursor-pointer rounded-md bg-linear-to-l from-[#00eaff] to-[#5066e8] text-base font-bold text-white shadow-lg transition duration-300 hover:-translate-y-0.5 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:h-17 sm:text-lg">
            {login.isPending ? "جاري الدخول…" : "تسجيل دخول"}
          </button>
        </form>
      </div>

      {/* خلفية الأمواج */}
      <svg
        className="pointer-events-none fixed inset-x-0 bottom-0 z-0 h-32 w-full sm:h-48 lg:h-60"
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        aria-hidden="true">
        <path
          className="wave wave-1"
          fill="#d7f1f9"
          d="M0 70C240 20 480 20 720 70S1200 120 1440 70S1920 20 2160 70S2640 120 2880 70V240H0Z"
        />

        <path
          className="wave wave-2"
          fill="#a9e0f8"
          d="M0 105C240 60 480 60 720 105S1200 150 1440 105S1920 60 2160 105S2640 150 2880 105V240H0Z"
        />

        <path
          className="wave wave-3"
          fill="#7badf0"
          d="M0 140C240 105 480 105 720 140S1200 175 1440 140S1920 105 2160 105S2640 175 2880 140V240H0Z"
        />
      </svg>
    </main>
  );
}
