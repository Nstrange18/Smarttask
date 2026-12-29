// src/pages/Settings.jsx
import { Icon } from "@iconify/react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import Button from "../components/ui/button.jsx";
import ConfirmDialog from "../components/ui/alert-dialog.jsx";
import { useState, useRef } from "react";
import api from "../api/axios";
import { deleteAccount } from "../api/user";
import PasswordInput from "../component/PasswordInput";
import useTheme from "../hooks/useTheme";

export default function Settings() {
  const navigate = useNavigate();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const passwordLock = useRef(false);
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  const [form, setForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  async function handleDeleteAccount() {
    try {
      await deleteAccount();
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      navigate("/signup", { replace: true });
      toast.success("Account deleted.");
    } catch (error) {
      throw new Error(error?.response?.data?.message || "Unable to delete account. Please try again.");
    }
  }

  async function handlePasswordChange(e) {
    e.preventDefault();
    if (passwordLock.current) return;
    if (!form.currentPassword || !form.newPassword || !form.confirmPassword) {
      toast.error("All fields are required.");
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    passwordLock.current = true;
    setSavingPassword(true);
    try {
      await api.put("/auth/change-password", {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      toast.success("Password updated successfully.");
      setForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (error) {
      toast.error(error?.response?.data?.message || "Unable to update password.");
    } finally {
      passwordLock.current = false;
      setSavingPassword(false);
    }
  }

  return (
    <div
      className={`flex w-full min-h-screen justify-center py-12 px-6 transition-colors duration-300 ${
        isDark ? "bg-[#050816]" : "bg-gray-100"
      }`}
    >
      <div
        className={`w-full max-w-2xl rounded-2xl p-8 border shadow-xl transition-colors duration-300 ${
          isDark
            ? "bg-[#0b1020]/95 border-[#252b47] text-gray-100"
            : "bg-white border-gray-200 text-gray-900"
        }`}
      >
        {/* PAGE TITLE */}
        <h1
          className={`text-2xl font-bold mb-6 ${
            isDark ? "text-[#a5b4fc]" : "text-accent"
          }`}
        >
          Settings
        </h1>

        {/* ============= APPEARANCE ============= */}
        <section
          className={`mb-10 pb-8 border-b transition-colors duration-300 ${
            isDark ? "border-[#252b47]" : "border-b-brand"
          }`}
        >
          <h2
            className={`text-lg font-semibold mb-4 ${
              isDark ? "text-gray-200" : "text-[#6668a3]"
            }`}
          >
            Appearance
          </h2>

          <div
            className={`flex items-center justify-between rounded-xl p-4 shadow transition-colors duration-300 ${
              isDark ? "bg-[#111827]" : "bg-gray-50"
            }`}
          >
            <div className="flex items-center gap-3">
              <Icon
                icon="mdi:weather-night"
                width={28}
                className={isDark ? "text-yellow-300" : "text-accent"}
              />
              <span
                className={`font-medium ${
                  isDark ? "text-gray-100" : "text-gray-700"
                }`}
              >
                Dark Mode
              </span>
            </div>

            {/* TOGGLE SWITCH */}
            <Button
              type="button"
              onClick={toggleTheme}
              role="switch"
              aria-label="Dark mode"
              aria-checked={isDark}
              className={`relative inline-flex items-center h-6 w-12 rounded-full transition-colors duration-300 ${
                isDark ? "bg-[#4f46e5]" : "bg-gray-300"
              }`}
            >
              <span
                className={`absolute w-4 h-4 rounded-full bg-white shadow transform transition-transform duration-300 ${
                  isDark ? "translate-x-7" : "translate-x-1"
                }`}
              />
            </Button>
          </div>
        </section>

        {/* ============= SECURITY: PASSWORD ============= */}
        <section
          className={`mb-10 pb-8 border-b transition-colors duration-300 ${
            isDark ? "border-[#252b47]" : "border-b-brand"
          }`}
        >
          <h2
            className={`text-lg font-semibold mb-4 ${
              isDark ? "text-gray-200" : "text-[#6668a3]"
            }`}
          >
            Security
          </h2>

          <div
            className={`rounded-xl p-6 border transition-colors duration-300 ${
              isDark
                ? "bg-[#020617] border-[#1d233a]"
                : "bg-gray-50 border-accent"
            }`}
          >
            <h3
              className={`font-medium mb-3 ${
                isDark ? "text-[#a5b4fc]" : "text-brand"
              }`}
            >
              Reset Password
            </h3>

            <form onSubmit={handlePasswordChange} className="space-y-3">
              <PasswordInput
                label="Current Password"
                name="currentPassword"
                value={form.currentPassword}
                onChange={(e) =>
                  setForm({ ...form, [e.target.name]: e.target.value })
                }
              />
              <PasswordInput
                label="New Password"
                name="newPassword"
                value={form.newPassword}
                onChange={(e) =>
                  setForm({ ...form, [e.target.name]: e.target.value })
                }
              />
              <PasswordInput
                label="Confirm New Password"
                name="confirmPassword"
                value={form.confirmPassword}
                onChange={(e) =>
                  setForm({ ...form, [e.target.name]: e.target.value })
                }
              />

              <Button
                type="submit"
                disabled={savingPassword}
                className={`w-full py-3 rounded-xl mt-2 font-medium cursor-pointer transition-colors duration-300 ${
                  isDark
                    ? "bg-[#4f46e5] hover:bg-[#6366f1] text-white"
                    : "bg-accent hover:bg-[#4246d2] text-white"
                }`}
              >
                {savingPassword ? "Saving…" : "Update Password"}
              </Button>
            </form>
          </div>
        </section>

        {/* ============= DANGER ZONE ============= */}
        <section>
          <h2 className="text-lg font-semibold text-red-500 mb-4">
            Danger Zone
          </h2>

          <div
            className={`rounded-xl p-6 border transition-colors duration-300 ${
              isDark
                ? "bg-[#1f2937] border-red-700"
                : "bg-red-50 border-red-200"
            }`}
          >
            <p className={`mb-4 ${isDark ? "text-red-200" : "text-red-700"}`}>
              Once you delete your account, all your tasks and data will be
              permanently removed. This action cannot be undone.
            </p>

            <Button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-3 rounded-xl transition-colors duration-300 cursor-pointer flex items-center justify-center gap-2"
            >
              <Icon icon="mdi:trash-can" width={22} />
              Delete Account
            </Button>
          </div>
        </section>
        <ConfirmDialog open={deleteOpen} onOpenChange={setDeleteOpen}
          title="Delete account?" description="Your account and all your tasks will be permanently deleted. This cannot be undone."
          confirmLabel="Delete account" onConfirm={handleDeleteAccount} />
      </div>
    </div>
  );
}
