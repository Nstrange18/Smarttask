import { useEffect, useRef, useState } from "react";
import { FiCamera, FiMail, FiUser } from "react-icons/fi";
import { updateProfile } from "../api/user";
import { isLocalDemo } from "../lib/demo.js";
import { toast } from "sonner";
import Button from "../components/ui/button.jsx";

const formats = ["image/jpeg", "image/png", "image/webp"];

export default function Profile({ user, setUser }) {
  const [name, setName] = useState(user.name || "");
  const [email, setEmail] = useState(user.email || "");
  const [photo, setPhoto] = useState(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const picker = useRef(null);
  const busy = useRef(false);
  const initials = (name.trim() || "User").split(/\s+/).slice(0, 2).map(word => word[0].toUpperCase()).join("");
  const picture = photo?.url || user.profilePic;

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  async function choose(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy.current) return;
    if (!formats.includes(file.type) || file.size > 5 * 1024 * 1024) {
      toast.error("Choose a JPG, PNG or WebP image up to 5 MB.");
      return;
    }
    busy.current = true;
    setChecking(true);
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      setPhoto({ file, url });
    } catch {
      URL.revokeObjectURL(url);
      toast.error("This image couldn’t be opened. Choose another photo.");
    } finally {
      busy.current = false;
      setChecking(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy.current) return;
    if (!name.trim()) return toast.error("Enter your name.");
    busy.current = true;
    setSaving(true);
    const data = new FormData();
    data.append("name", name.trim());
    data.append("email", email.trim());
    if (photo) data.append("profilePhoto", photo.file);
    try {
      const { data: updated } = await updateProfile(data);
      if (!isLocalDemo) localStorage.setItem("user", JSON.stringify(updated));
      setUser(updated);
      setName(updated.name);
      setEmail(updated.email);
      setPhoto(null);
      toast.success("Profile updated", { description: isLocalDemo ? "Changes reset when you reload the demo." : "Your changes have been saved." });
    } catch (error) {
      toast.error("Update failed", { description: error.response?.data?.message || "Please try again." });
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <section className="st-profile">
      <h1>Your profile</h1>
      <form onSubmit={submit}>
        <div className="st-photo-row">
          <input hidden type="file" accept={formats.join(",")} ref={picker} onChange={choose} aria-label="Profile photo" />
          <Button className="st-portrait" aria-label="Choose profile picture" disabled={saving || checking} onClick={() => picker.current.click()}>
            {picture ? <img key={picture} src={picture} alt="Profile preview" /> : <span>{initials}</span>}
            <span className="st-camera"><FiCamera size={17} aria-hidden="true" /></span>
          </Button>
          <div>
            <div className="st-photo-controls">
              <Button variant="secondary" disabled={saving || checking} onClick={() => picker.current.click()}>
                {checking ? "Checking…" : picture ? "Change photo" : "Upload photo"}
              </Button>
              {photo && <Button variant="ghost" disabled={saving || checking} onClick={() => setPhoto(null)}>Discard</Button>}
            </div>
            <p role="status">{photo ? "Preview only. Update your profile to save." : "JPG, PNG or WebP · Up to 5 MB"}</p>
          </div>
        </div>
        <div className="st-profile-fields">
          <label>Name<span><FiUser aria-hidden="true" /><input name="name" autoComplete="name" required disabled={saving} value={name} onChange={event => setName(event.target.value)} /></span></label>
          <label>Email<span><FiMail aria-hidden="true" /><input type="email" name="email" autoComplete="email" required disabled={saving} value={email} onChange={event => setEmail(event.target.value)} /></span></label>
        </div>
        <footer><Button type="submit" variant="primary" disabled={saving || checking}>{saving ? "Updating…" : "Update Profile"}</Button></footer>
      </form>
    </section>
  );
}
