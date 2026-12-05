import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import { UserRole, UserStatus } from '../../types/vibely';
import { formatEventDate } from '../../lib/format';
import { useVibely } from '../../lib/store';
import { DropdownSelect } from '../../components/DropdownSelect';

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'customer', label: 'Customer' },
  { value: 'organizer', label: 'Organizer' },
  { value: 'inspector', label: 'Gate Inspector' },
  { value: 'administrator', label: 'Administrator' },
];

export const StaffTeamPage: React.FC = () => {
  const { db, currentUser, provisionStaffUser, updateUserRoleAndStatus } = useVibely();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('inspector');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (q && !`${u.name} ${u.email} ${u.role}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [db.users, search, roleFilter]);

  const stats = useMemo(() => {
    const activeStaff = db.users.filter(
      (u) => u.role !== 'customer' && (u.status ?? 'active') === 'active'
    ).length;
    const disabled = db.users.filter((u) => u.status === 'disabled').length;
    return {
      total: db.users.length,
      activeStaff,
      disabled,
    };
  }, [db.users]);

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const res = await provisionStaffUser(name, email, role, password);
      if (!res.ok) {
        setFormError(res.error ?? 'Could not provision account.');
        return;
      }
      setName('');
      setEmail('');
      setPassword('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A5C46]">
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          <span>Access control</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14181F] mt-0.5">
          Team & role provisioning
        </h1>
        <p className="text-sm text-[#5A6270] mt-0.5">
          Create organizer, inspector, and admin accounts or suspend access immediately.
        </p>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-5">
          <p className="text-xs font-semibold text-[#5A6270]">Total directory accounts</p>
          <p className="font-display text-2xl font-extrabold text-[#14181F] mt-1 tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-5">
          <p className="text-xs font-semibold text-[#5A6270]">Active staff members</p>
          <p className="font-display text-2xl font-extrabold text-[#0A5C46] mt-1 tabular-nums">
            {stats.activeStaff}
          </p>
        </div>
        <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-5">
          <p className="text-xs font-semibold text-[#5A6270]">Disabled accounts</p>
          <p className="font-display text-2xl font-extrabold text-[#B91C1C] mt-1 tabular-nums">
            {stats.disabled}
          </p>
        </div>
      </div>

      {/* Provision New Account Form */}
      <form
        onSubmit={handleProvision}
        className="rounded-[20px] bg-white border border-[#DDD7C9] p-6 space-y-4"
      >
        <h2 className="font-display text-base font-bold text-[#14181F] flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
          Provision staff or user account
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-3">
            <label className="block text-xs font-bold text-[#14181F] mb-1" htmlFor="team-name">
              Full name
            </label>
            <input
              id="team-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Chidi Nwosu"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F]"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-bold text-[#14181F] mb-1" htmlFor="team-email">
              Work email
            </label>
            <input
              id="team-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="chidi@vibely.ng"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F]"
            />
          </div>

          <div className="lg:col-span-2">
            <DropdownSelect
              id="team-role"
              label="Role"
              value={role}
              onChange={(val) => setRole(val)}
              options={ROLE_OPTIONS}
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-bold text-[#14181F] mb-1" htmlFor="team-pass">
              Temp password
            </label>
            <input
              id="team-pass"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 6 chars"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F]"
            />
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0A5C46] text-white text-sm font-bold hover:bg-[#074635] disabled:opacity-60 transition-colors min-h-[44px] cursor-pointer"
            >
              {submitting ? 'Adding…' : 'Add member'}
            </button>
          </div>
        </div>

        {formError && (
          <p role="alert" className="text-xs font-bold text-[#B91C1C] bg-[#FEE2E2] px-3.5 py-2.5 rounded-xl">
            {formError}
          </p>
        )}
      </form>

      {/* Member Directory */}
      <div className="rounded-[20px] bg-white border border-[#DDD7C9] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#DDD7C9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-[#5A6270] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search team by name or email…"
              className="w-full pl-10 pr-3 py-2 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F]"
            />
          </div>

          <DropdownSelect
            ariaLabel="Filter members by role"
            compact
            value={roleFilter}
            onChange={setRoleFilter}
            menuAlign="right"
            className="w-full sm:w-44"
            options={[
              { value: 'ALL', label: 'All roles', icon: <Users className="w-3.5 h-3.5 text-[#0A5C46]" /> },
              ...ROLE_OPTIONS,
            ]}
          />
        </div>

        {/* Mobile stacked member cards */}
        <div className="md:hidden divide-y divide-[#DDD7C9]">
          {filteredUsers.length === 0 ? (
            <p className="py-10 px-4 text-center text-sm text-[#5A6270]">
              No matching team members found.
            </p>
          ) : (
            filteredUsers.map((member) => {
              const status: UserStatus = member.status ?? 'active';
              const isSelf = currentUser?.id === member.id;
              return (
                <div key={member.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#14181F] truncate">
                        {member.name}
                        {isSelf && (
                          <span className="ml-1.5 text-[11px] font-semibold text-[#0A5C46]">
                            (You)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#5A6270] truncate">{member.email}</p>
                      <p className="text-[11px] text-[#5A6270] tabular-nums mt-0.5">
                        Joined {formatEventDate(member.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${
                        status === 'active' ? 'text-[#0A5C46]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {status === 'active' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {status === 'active' ? 'Active' : 'Disabled'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2.5 pt-1">
                    <div className="flex-1">
                      <DropdownSelect
                        compact
                        ariaLabel={`Role for ${member.email}`}
                        value={member.role}
                        onChange={(nextRole) =>
                          void updateUserRoleAndStatus(member.id, nextRole as UserRole, status)
                        }
                        options={ROLE_OPTIONS}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={isSelf}
                      onClick={() =>
                        void updateUserRoleAndStatus(
                          member.id,
                          member.role,
                          status === 'active' ? 'disabled' : 'active'
                        )
                      }
                      className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors disabled:opacity-40 min-h-[44px] shrink-0 cursor-pointer ${
                        status === 'active'
                          ? 'border-[#FCA5A5] text-[#B91C1C] hover:bg-[#FEE2E2]'
                          : 'border-[#A7F3D0] text-[#0A5C46] hover:bg-[#ECFDF5]'
                      }`}
                    >
                      {status === 'active' ? (
                        <>
                          <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                          Disable
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          Re-enable
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#DDD7C9] bg-[#FBF9F5] text-[11px] font-bold uppercase tracking-wider text-[#5A6270]">
                <th className="py-3.5 px-5">Member</th>
                <th className="py-3.5 px-4">Joined</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-5 text-right">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD7C9] text-sm">
              {filteredUsers.map((member) => {
                const status: UserStatus = member.status ?? 'active';
                const isSelf = currentUser?.id === member.id;
                return (
                  <tr key={member.id} className="hover:bg-[#FBF9F5]">
                    <td className="py-3.5 px-5">
                      <p className="font-bold text-[#14181F]">
                        {member.name}
                        {isSelf && (
                          <span className="ml-2 text-[11px] font-semibold text-[#0A5C46]">
                            (You)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#5A6270]">{member.email}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#5A6270] tabular-nums whitespace-nowrap">
                      {formatEventDate(member.createdAt)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="w-40">
                        <DropdownSelect
                          compact
                          ariaLabel={`Role for ${member.email}`}
                          value={member.role}
                          onChange={(nextRole) =>
                            void updateUserRoleAndStatus(member.id, nextRole as UserRole, status)
                          }
                          options={ROLE_OPTIONS}
                        />
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold ${
                          status === 'active' ? 'text-[#0A5C46]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {status === 'active' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {status === 'active' ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() =>
                          void updateUserRoleAndStatus(
                            member.id,
                            member.role,
                            status === 'active' ? 'disabled' : 'active'
                          )
                        }
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-xs font-bold transition-colors disabled:opacity-40 cursor-pointer ${
                          status === 'active'
                            ? 'border-[#FCA5A5] text-[#B91C1C] hover:bg-[#FEE2E2]'
                            : 'border-[#A7F3D0] text-[#0A5C46] hover:bg-[#ECFDF5]'
                        }`}
                      >
                        {status === 'active' ? (
                          <>
                            <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                            Disable
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            Re-enable
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
