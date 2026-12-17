import { supabase } from '#lib/supabase.js';
import { auth } from '#lib/state/auth.svelte.js';
import type { Household, Member, ReceivedInvite, SentInvite } from '#lib/types.js';

const CURRENT_HOUSEHOLD_KEY = 'mealoop.currentHouseholdId';

// Households (families) the user belongs to, the one currently open,
// its members and invites. Every user owns exactly one household and can be
// a guest in others. Action methods return an error message, or null on success.
class FamilyState {
  households = $state<Household[]>([]);
  currentId = $state<string | null>(null);
  receivedInvites = $state<ReceivedInvite[]>([]);
  // members and sent invites of the current household (loaded on the family page)
  members = $state<Member[]>([]);
  sentInvites = $state<SentInvite[]>([]);
  loaded = $state(false);
  error = $state('');

  current = $derived(this.households.find((household) => household.id === this.currentId) ?? null);
  own = $derived(this.households.find((household) => household.owner_id === auth.user?.id) ?? null);
  isOwner = $derived(this.current !== null && this.current.owner_id === auth.user?.id);

  async load(): Promise<void> {
    const [householdsResult, invitesResult] = await Promise.all([
      supabase.from('households').select('*').order('created_at'),
      supabase.rpc('my_invites')
    ]);

    if (householdsResult.error || invitesResult.error) {
      this.error = (householdsResult.error ?? invitesResult.error)?.message ?? '';
      return;
    }

    this.households = householdsResult.data;
    this.receivedInvites = invitesResult.data;
    this.error = '';
    this.select(this.#pickCurrentId());
    this.loaded = true;
  }

  // The household opened last time, if the user still belongs to it, otherwise their own.
  #pickCurrentId(): string | null {
    const savedId = localStorage.getItem(CURRENT_HOUSEHOLD_KEY);
    const savedStillAvailable = this.households.some((household) => household.id === savedId);
    if (savedId && savedStillAvailable) {
      return savedId;
    }
    return this.own?.id ?? this.households[0]?.id ?? null;
  }

  select(householdId: string | null): void {
    this.currentId = householdId;
    if (householdId) {
      localStorage.setItem(CURRENT_HOUSEHOLD_KEY, householdId);
    }
  }

  reset(): void {
    this.households = [];
    this.currentId = null;
    this.receivedInvites = [];
    this.members = [];
    this.sentInvites = [];
    this.loaded = false;
    this.error = '';
  }

  async rename(name: string): Promise<string | null> {
    if (!this.currentId) {
      return 'Семья не выбрана';
    }
    const { error } = await supabase
      .from('households')
      .update({ name: name.trim() })
      .eq('id', this.currentId);
    if (error) {
      return error.message;
    }
    await this.load();
    return null;
  }

  // Members of the current household; the owner also sees pending invites.
  async loadMembers(): Promise<string | null> {
    if (!this.currentId) {
      return null;
    }
    const membersResult = await supabase.rpc('household_members_list', {
      target_household_id: this.currentId
    });
    if (membersResult.error) {
      return membersResult.error.message;
    }
    this.members = membersResult.data;

    if (!this.isOwner) {
      this.sentInvites = [];
      return null;
    }
    const invitesResult = await supabase
      .from('household_invites')
      .select('*')
      .eq('household_id', this.currentId)
      .order('created_at');
    if (invitesResult.error) {
      return invitesResult.error.message;
    }
    this.sentInvites = invitesResult.data;
    return null;
  }

  async invite(email: string): Promise<string | null> {
    if (!this.currentId) {
      return 'Семья не выбрана';
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail === auth.user?.email?.toLowerCase()) {
      return 'Нельзя пригласить самого себя';
    }
    if (this.members.some((member) => member.email.toLowerCase() === normalizedEmail)) {
      return 'Этот человек уже в семье';
    }

    const { error } = await supabase
      .from('household_invites')
      .insert({ household_id: this.currentId, email: normalizedEmail });
    if (error) {
      // 23505: unique_violation on (household_id, email)
      return error.code === '23505' ? 'Приглашение уже отправлено' : error.message;
    }
    return this.loadMembers();
  }

  async revokeInvite(inviteId: string): Promise<string | null> {
    const { error } = await supabase.from('household_invites').delete().eq('id', inviteId);
    if (error) {
      return error.message;
    }
    return this.loadMembers();
  }

  async removeMember(userId: string): Promise<string | null> {
    if (!this.currentId) {
      return 'Семья не выбрана';
    }
    const { error } = await supabase
      .from('household_members')
      .delete()
      .eq('household_id', this.currentId)
      .eq('user_id', userId);
    if (error) {
      return error.message;
    }
    return this.loadMembers();
  }

  // A guest leaves the current household and returns to their own.
  async leave(): Promise<string | null> {
    if (!this.currentId || !auth.user) {
      return 'Семья не выбрана';
    }
    const { error } = await supabase
      .from('household_members')
      .delete()
      .eq('household_id', this.currentId)
      .eq('user_id', auth.user.id);
    if (error) {
      return error.message;
    }
    this.select(this.own?.id ?? null);
    await this.load();
    return null;
  }

  async acceptInvite(inviteId: string): Promise<string | null> {
    const { data: householdId, error } = await supabase.rpc('accept_invite', {
      invite_id: inviteId
    });
    if (error) {
      return error.message;
    }
    this.select(householdId);
    await this.load();
    return null;
  }

  async declineInvite(inviteId: string): Promise<string | null> {
    const { error } = await supabase.from('household_invites').delete().eq('id', inviteId);
    if (error) {
      return error.message;
    }
    await this.load();
    return null;
  }
}

export const family = new FamilyState();
