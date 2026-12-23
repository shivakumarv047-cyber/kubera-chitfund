"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, QrCode, Users, ShieldCheck, Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  createStaffUserAction,
  saveUpiSettingsAction,
  toggleUserActiveAction,
  uploadUpiQrAction,
} from "@/lib/actions/settings";
import type { Profile, UpiSettings } from "@/types/database";

export function SettingsManager({
  upi,
  profiles,
  isOwner,
}: {
  upi: UpiSettings | null;
  profiles: Profile[];
  isOwner: boolean;
}) {
  const router = useRouter();
  const [payeeName, setPayeeName] = useState(upi?.payee_name ?? "Kubera Chit Funds");
  const [upiId, setUpiId] = useState(upi?.upi_id ?? "");
  const [instEn, setInstEn] = useState(upi?.instructions_en ?? "");
  const [instTa, setInstTa] = useState(upi?.instructions_ta ?? "");
  const [qrUrl, setQrUrl] = useState(upi?.qr_public_url ?? "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Add staff form
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPhone, setStaffPhone] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffRole, setStaffRole] = useState<"staff" | "owner">("staff");
  const [inviting, setInviting] = useState(false);

  async function handleSaveUpi(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await saveUpiSettingsAction({
        payee_name: payeeName,
        upi_id: upiId,
        instructions_en: instEn,
        instructions_ta: instTa,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Failed to save UPI settings.");
        return;
      }
      toast.success("UPI settings saved!");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleQrUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await uploadUpiQrAction(fd);
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "QR upload failed.");
        return;
      }
      setQrUrl(res.data.url);
      toast.success("UPI QR image uploaded! Members can now see it.");
      router.refresh();
    } finally {
      setUploading(false);
    }
  }

  async function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true);
    try {
      const res = await createStaffUserAction({
        full_name: staffName,
        email: staffEmail,
        phone: staffPhone,
        password: staffPassword,
        role: staffRole,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Could not create user.");
        return;
      }
      toast.success(`${staffRole.toUpperCase()} account created!`);
      setStaffName("");
      setStaffEmail("");
      setStaffPhone("");
      setStaffPassword("");
      router.refresh();
    } finally {
      setInviting(false);
    }
  }

  async function handleToggleActive(p: Profile) {
    const res = await toggleUserActiveAction(p.id, !p.is_active);
    if (!res.ok) {
      toast.error(res.error ?? "Could not update account status.");
      return;
    }
    toast.success(`${p.full_name} ${p.is_active ? "deactivated" : "activated"}.`);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold">Settings &amp; UPI QR</h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Upload your UPI QR code for members and manage Staff / Owner accounts.
        </p>
      </div>

      {/* UPI QR Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-gold" />
            Owner UPI QR &amp; Instructions
          </CardTitle>
          <CardDescription>
            Members see this QR code on their payment screen. Submitted UPI payments count only after you confirm them.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-3">
            {qrUrl ? (
              <div className="rounded-2xl border-2 border-gold/40 bg-white p-3 flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrUrl} alt="UPI QR" className="max-h-56 w-auto rounded-lg object-contain" />
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                No QR uploaded yet
              </div>
            )}
            {isOwner && (
              <label className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-input bg-card hover:bg-secondary py-2 px-3 text-xs font-semibold cursor-pointer">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {uploading ? "Uploading..." : "Upload QR Image (PNG/JPG)"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleQrUpload}
                  disabled={uploading}
                />
              </label>
            )}
          </div>

          <form onSubmit={handleSaveUpi} className="md:col-span-2 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="s-payee">Payee Name</Label>
                <Input id="s-payee" value={payeeName} onChange={(e) => setPayeeName(e.target.value)} disabled={!isOwner} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-upi">UPI ID</Label>
                <Input id="s-upi" placeholder="kuberachits@upi" value={upiId} onChange={(e) => setUpiId(e.target.value)} disabled={!isOwner} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-en">Member Instructions (English)</Label>
              <Textarea id="s-en" rows={2} value={instEn} onChange={(e) => setInstEn(e.target.value)} disabled={!isOwner} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-ta">Member Instructions (தமிழ்)</Label>
              <Textarea id="s-ta" rows={2} value={instTa} onChange={(e) => setInstTa(e.target.value)} disabled={!isOwner} />
            </div>
            {isOwner && (
              <Button type="submit" variant="gold" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save UPI Details
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Owner Staff Management */}
      {isOwner && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserPlus className="h-4 w-4 text-emerald-brand" />
                Add Staff / Owner Login
              </CardTitle>
              <CardDescription>
                Staff can add members and record payments, but cannot delete data or confirm member UPI submissions.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateStaff} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="st-name">Full Name</Label>
                    <Input id="st-name" value={staffName} onChange={(e) => setStaffName(e.target.value)} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="st-role">Role</Label>
                    <Select id="st-role" value={staffRole} onChange={(e) => setStaffRole(e.target.value as "staff" | "owner")}>
                      <option value="staff">Staff (No Delete)</option>
                      <option value="owner">Owner (Full Access)</option>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="st-email">Email</Label>
                  <Input id="st-email" type="email" value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} required />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="st-phone">Phone</Label>
                    <Input id="st-phone" value={staffPhone} onChange={(e) => setStaffPhone(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="st-pwd">Password (min 8 chars)</Label>
                    <Input id="st-pwd" type="password" minLength={8} value={staffPassword} onChange={(e) => setStaffPassword(e.target.value)} required />
                  </div>
                </div>
                <Button type="submit" variant="gold" className="w-full" disabled={inviting}>
                  {inviting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create Account
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4 text-gold" />
                Registered Accounts ({profiles.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-96 overflow-y-auto">
              {profiles.map((p) => (
                <div key={p.id} className="rounded-xl border border-border p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate flex items-center gap-1.5">
                      {p.full_name || p.email}
                      <Badge variant={p.role === "owner" ? "gold" : p.role === "staff" ? "violet" : "secondary"}>
                        <ShieldCheck className="h-3 w-3" />
                        {p.role}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground truncate">{p.email}</div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleToggleActive(p)}>
                    {p.is_active ? "Disable" : "Enable"}
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
