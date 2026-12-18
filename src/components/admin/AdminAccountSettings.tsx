'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Mail, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { FEATURES } from '@/lib/features';
import type { AdminProfile } from '@/types';
import { PointsSettings } from './PointsSettings';
import { Button, Card, Field, Pill, SectionHeader, inputCls } from './ui';

export const AdminAccountSettings: React.FC = () => {
  const { adminProfile, setAdminProfile, requestConfirm, showToast } = usePoboApp();
  const [accounts, setAccounts] = useState<AdminProfile[]>([]);
  const [loading, setLoading] = useState(true);

  // Self account form (passwordless OTP-only)
  const [myUsername, setMyUsername] = useState(adminProfile?.username || '');
  const [myEmail, setMyEmail] = useState(adminProfile?.email || '');
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpCode, setEmailOtpCode] = useState('');
  const [emailPreviewCode, setEmailPreviewCode] = useState<string | null>(null);
  const [savingSelf, setSavingSelf] = useState(false);

  // Superadmin add-admin form (passwordless OTP-only)
  const [newAdminUser, setNewAdminUser] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [addOtpSent, setAddOtpSent] = useState(false);
  const [addOtpCode, setAddOtpCode] = useState('');
  const [addPreviewCode, setAddPreviewCode] = useState<string | null>(null);
  const [addingAdmin, setAddingAdmin] = useState(false);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/accounts', { cache: 'no-store' });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        me?: AdminProfile;
        accounts?: AdminProfile[];
      } | null;
      if (res.ok && data?.ok && data.me) {
        setAdminProfile(data.me);
        setMyUsername(data.me.username);
        setMyEmail(data.me.email);
        setAccounts(data.accounts || [data.me]);
      }
    } finally {
      setLoading(false);
    }
  }, [setAdminProfile]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const me = adminProfile;
  const isSuperadmin = me?.role === 'superadmin';
  const emailChanged = Boolean(me && myEmail.trim().toLowerCase() !== me.email.toLowerCase());

  const requestSelfEmailOtp = async () => {
    setSavingSelf(true);
    try {
      const res = await fetch('/api/admin/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request_email_otp',
          email: myEmail.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        showToast('error', data?.error || 'Gagal mengirim OTP ke email baru.', 'Email Admin');
        return;
      }
      setEmailOtpSent(true);
      setEmailPreviewCode(data.previewCode || null);
      showToast('success', `Kode OTP 6 digit telah dikirim ke ${data.maskedEmail || myEmail}.`, 'OTP Terkirim');
    } finally {
      setSavingSelf(false);
    }
  };

  const saveSelfAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (emailChanged && !emailOtpSent) {
      showToast('warning', 'Klik "Kirim OTP ke Email Baru" terlebih dahulu untuk memverifikasi email baru.', 'OTP Wajib');
      return;
    }
    setSavingSelf(true);
    try {
      const res = await fetch('/api/admin/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_self',
          username: myUsername.trim(),
          email: myEmail.trim(),
          emailOtp: emailOtpCode.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        showToast('error', data?.error || 'Gagal menyimpan pengaturan akun.', 'Pengaturan Admin');
        return;
      }
      if (data.me) setAdminProfile(data.me as AdminProfile);
      if (Array.isArray(data.accounts)) setAccounts(data.accounts as AdminProfile[]);
      setEmailOtpSent(false);
      setEmailOtpCode('');
      setEmailPreviewCode(null);
      showToast('success', 'Pengaturan akun admin berhasil diperbarui.', 'Tersimpan');
    } finally {
      setSavingSelf(false);
    }
  };

  const requestNewAdminOtp = async () => {
    if (!newAdminUser.trim() || !newAdminEmail.trim()) {
      showToast('warning', 'Lengkapi username dan email valid terlebih dahulu.', 'Data Belum Lengkap');
      return;
    }
    setAddingAdmin(true);
    try {
      const res = await fetch('/api/admin/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request_add_otp',
          username: newAdminUser.trim(),
          email: newAdminEmail.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        showToast('error', data?.error || 'Gagal mengirim OTP ke email calon admin.', 'Tambah Admin');
        return;
      }
      setAddOtpSent(true);
      setAddPreviewCode(data.previewCode || null);
      showToast('success', `OTP verifikasi dikirim ke ${data.maskedEmail || newAdminEmail}. Minta kode 6 digit dari tim kamu.`, 'OTP Terkirim');
    } finally {
      setAddingAdmin(false);
    }
  };

  const createTeamAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addOtpSent) {
      await requestNewAdminOtp();
      return;
    }
    setAddingAdmin(true);
    try {
      const res = await fetch('/api/admin/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_admin',
          username: newAdminUser.trim(),
          email: newAdminEmail.trim(),
          otp: addOtpCode.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        showToast('error', data?.error || 'Verifikasi OTP gagal.', 'Tambah Admin');
        return;
      }
      setAccounts(data.accounts as AdminProfile[]);
      setNewAdminUser('');
      setNewAdminEmail('');
      setAddOtpSent(false);
      setAddOtpCode('');
      setAddPreviewCode(null);
      showToast('success', 'Admin tim baru berhasil ditambahkan dan siap login menggunakan OTP email.', 'Admin Ditambahkan');
    } finally {
      setAddingAdmin(false);
    }
  };

  const toggleActive = async (acc: AdminProfile) => {
    const res = await fetch('/api/admin/accounts', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: acc.id, isActive: !acc.isActive }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      showToast('error', data?.error || 'Gagal mengubah status admin.', 'Admin');
      return;
    }
    setAccounts(data.accounts as AdminProfile[]);
    showToast('success', `Akun ${acc.username} ${!acc.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`, 'Status Diperbarui');
  };

  const deleteAdmin = (acc: AdminProfile) =>
    requestConfirm({
      title: `Hapus admin "${acc.username}"?`,
      message: `Akses admin untuk ${acc.email} akan langsung dicabut permanen.`,
      confirmLabel: 'Hapus Admin',
      isDestructive: true,
      onConfirm: async () => {
        const res = await fetch(`/api/admin/accounts?id=${acc.id}`, { method: 'DELETE' });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) {
          showToast('error', data?.error || 'Gagal menghapus admin.', 'Admin');
          return;
        }
        setAccounts(data.accounts as AdminProfile[]);
        showToast('success', `Admin ${acc.username} dihapus.`, 'Admin Dihapus');
      },
    });

  return (
    <div className="max-w-4xl space-y-6">
      <SectionHeader
        title="Pengaturan Admin"
        subtitle="Login Superadmin & Admin menggunakan OTP Email tanpa password. Kelola username, email, dan tim admin di sini."
        action={me ? <Pill tone={isSuperadmin ? 'dark' : 'zinc'}>{isSuperadmin ? 'Superadmin' : 'Admin Tim'}</Pill> : null}
      />

      {/* 1. Self Profile Settings */}
      <Card className="p-5">
        <form onSubmit={saveSelfAccount} className="space-y-4">
          <SectionHeader
            title="Akun Admin Saya"
            subtitle="Login cukup menggunakan kode OTP 6 digit yang dikirim ke email admin di bawah ini."
          />

          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Username">
              <input
                value={myUsername}
                onChange={e => setMyUsername(e.target.value)}
                required
                minLength={3}
                maxLength={60}
                className={inputCls}
                placeholder="admin"
              />
            </Field>
            <Field label="Email Admin (Wajib — untuk OTP Login)" hint="Email admin tidak dapat digunakan untuk akun member.">
              <input
                type="email"
                value={myEmail}
                onChange={e => {
                  setMyEmail(e.target.value);
                  setEmailOtpSent(false);
                  setEmailOtpCode('');
                }}
                required
                className={inputCls}
                placeholder="admin@email.com"
              />
            </Field>
          </div>

          {emailChanged && (
            <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-zinc-700">
                  <b>Verifikasi Email Baru:</b> Kirim kode OTP ke <b>{myEmail}</b> sebelum menyimpan perubahan email.
                </div>
                <Button variant="secondary" disabled={savingSelf} onClick={() => void requestSelfEmailOtp()}>
                  <Mail className="w-4 h-4" />
                  {emailOtpSent ? 'Kirim Ulang OTP' : 'Kirim OTP ke Email Baru'}
                </Button>
              </div>
              {emailPreviewCode && (
                <div className="text-xs font-mono bg-white border border-zinc-200 rounded px-3 py-2">
                  Mode Simulasi — Kode OTP: <b>{emailPreviewCode}</b>
                </div>
              )}
              {emailOtpSent && (
                <Field label="Masukkan Kode OTP 6 Digit (dari email baru)">
                  <input
                    value={emailOtpCode}
                    onChange={e => setEmailOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="000000"
                    className={`${inputCls} max-w-xs font-mono tracking-widest`}
                    required
                  />
                </Field>
              )}
            </div>
          )}

          <div className="flex justify-end">
            <Button variant="primary" type="submit" disabled={savingSelf || loading}>
              {savingSelf ? 'Menyimpan…' : 'Simpan Pengaturan Akun'}
            </Button>
          </div>
        </form>
      </Card>

      {/* 2. Superadmin-only Team Admin Management */}
      {isSuperadmin ? (
        <Card className="p-5 space-y-5">
          <SectionHeader
            title={`Kelola Tim Admin (${accounts.length})`}
            subtitle="Khusus Superadmin: tambahkan anggota tim sebagai Admin (login via OTP email, tanpa password)."
          />

          <form onSubmit={createTeamAdmin} className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 space-y-4">
            <div className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4" strokeWidth={1.75} /> Tambah Admin Tim Baru
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Username Admin">
                <input
                  value={newAdminUser}
                  onChange={e => setNewAdminUser(e.target.value)}
                  required
                  minLength={3}
                  placeholder="tim_batam"
                  className={inputCls}
                />
              </Field>
              <Field label="Email Admin (Wajib)" hint="Belum terdaftar sebagai member.">
                <input
                  type="email"
                  value={newAdminEmail}
                  onChange={e => {
                    setNewAdminEmail(e.target.value);
                    setAddOtpSent(false);
                    setAddOtpCode('');
                  }}
                  required
                  placeholder="tim@gmail.com"
                  className={inputCls}
                />
              </Field>
            </div>

            {addPreviewCode && (
              <div className="text-xs font-mono bg-white border border-zinc-200 rounded px-3 py-2">
                Mode Simulasi — Kode OTP untuk {newAdminEmail}: <b>{addPreviewCode}</b>
              </div>
            )}

            {addOtpSent && (
              <Field label={`Kode OTP 6 Digit yang dikirim ke ${newAdminEmail}`}>
                <input
                  value={addOtpCode}
                  onChange={e => setAddOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  maxLength={6}
                  required
                  placeholder="000000"
                  className={`${inputCls} max-w-xs font-mono tracking-widest`}
                />
              </Field>
            )}

            <div className="flex flex-wrap gap-2">
              {!addOtpSent ? (
                <Button variant="primary" type="submit" disabled={addingAdmin}>
                  <Mail className="w-4 h-4" /> {addingAdmin ? 'Mengirim OTP…' : 'Kirim OTP Verifikasi ke Email'}
                </Button>
              ) : (
                <>
                  <Button variant="primary" type="submit" disabled={addingAdmin || addOtpCode.length !== 6}>
                    <ShieldCheck className="w-4 h-4" /> {addingAdmin ? 'Menyimpan…' : 'Verifikasi OTP & Tambah Admin'}
                  </Button>
                  <Button variant="secondary" disabled={addingAdmin} onClick={() => void requestNewAdminOtp()}>
                    Kirim Ulang OTP
                  </Button>
                </>
              )}
            </div>
          </form>

          <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
            {accounts.map(acc => {
              const isSelf = acc.id === me?.id;
              return (
                <div key={acc.id} className="p-4 bg-white flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-zinc-900">{acc.username}</span>
                      <Pill tone={acc.role === 'superadmin' ? 'dark' : 'zinc'}>
                        {acc.role === 'superadmin' ? 'Superadmin' : 'Admin'}
                      </Pill>
                      <Pill tone={acc.isActive ? 'green' : 'red'}>
                        {acc.isActive ? 'Aktif' : 'Nonaktif'}
                      </Pill>
                      {isSelf && <span className="text-xs text-zinc-400">(Kamu)</span>}
                    </div>
                    <div className="text-xs text-zinc-500 mt-0.5 break-all">{acc.email}</div>
                  </div>
                  {!isSelf && acc.role !== 'superadmin' && (
                    <div className="flex flex-wrap gap-1.5">
                      <Button variant="ghost" onClick={() => void toggleActive(acc)}>
                        {acc.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </Button>
                      <Button variant="danger" onClick={() => deleteAdmin(acc)}>
                        <Trash2 className="w-3.5 h-3.5" /> Hapus
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      ) : (
        <Card className="p-5">
          <div className="flex items-start gap-3 text-sm text-zinc-600">
            <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.75} />
            <div>
              <p className="font-semibold text-zinc-900">Akses Admin Tim</p>
              <p className="text-xs text-zinc-500 mt-1">
                Kamu dapat mengelola event, peserta, check-in, rekap, serta mengubah username/email akunmu sendiri via OTP. Penambahan atau penghapusan akun admin lain hanya dapat dilakukan oleh <b>Superadmin</b>.
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Optional Points Settings if feature flag enabled */}
      {FEATURES.pointsSystem && <PointsSettings />}
    </div>
  );
};
