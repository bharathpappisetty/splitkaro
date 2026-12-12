import type { GroupRecord, MemberRow, Repositories, UnitOfWork } from '@/repositories/interfaces';
import { newId, nowIso } from '@/utils/ids';
import { ApplicationError } from './errors';
import {
  normaliseGroupInput,
  normaliseMemberInput,
  type GroupInput,
  type MemberInput,
} from './validation';

export interface GroupDetail {
  group: GroupRecord;
  members: MemberRow[];
}

export async function listGroups(uow: UnitOfWork): Promise<GroupRecord[]> {
  return uow.repositories.groups.list();
}

export async function getGroupDetail(uow: UnitOfWork, groupId: string): Promise<GroupDetail> {
  const group = await requireGroup(uow.repositories, groupId);
  const members = await uow.repositories.members.listByGroup(groupId);
  return { group, members };
}

/**
 * Creates a group and its first member (the creator, as manager) in one transaction.
 * The currency is fixed at creation: one currency per group in V1.
 */
export async function createGroup(
  uow: UnitOfWork,
  input: GroupInput & { managerName: string },
): Promise<GroupRecord> {
  const group = normaliseGroupInput(input, { requireCurrency: true });
  const manager = normaliseMemberInput({ name: input.managerName, role: 'manager' });
  const now = nowIso();
  const groupId = newId();

  return uow.transaction(async (repos) => {
    const record: GroupRecord = {
      id: groupId,
      ...group,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    await repos.groups.insert(record);
    await repos.members.insert({
      id: newId(),
      groupId,
      name: manager.name,
      phone: manager.phone,
      avatarRef: null,
      role: 'manager',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });
    await logActivity(
      repos,
      groupId,
      'group.created',
      'group',
      groupId,
      `Created group "${record.name}"`,
    );
    return record;
  });
}

/** Edits group details. Currency is not editable here, and archived groups are read-only. */
export async function updateGroup(
  uow: UnitOfWork,
  groupId: string,
  input: GroupInput,
): Promise<GroupRecord> {
  const normalised = normaliseGroupInput(input, { requireCurrency: false });
  return uow.transaction(async (repos) => {
    const existing = await requireGroup(repos, groupId);
    requireActive(existing);
    const updatedAt = nowIso();
    await repos.groups.update({
      id: groupId,
      name: normalised.name,
      description: normalised.description,
      icon: normalised.icon,
      startDate: normalised.startDate,
      endDate: normalised.endDate,
      updatedAt,
    });
    await logActivity(
      repos,
      groupId,
      'group.updated',
      'group',
      groupId,
      `Updated group "${normalised.name}"`,
    );
    return { ...existing, ...normalised, updatedAt };
  });
}

/** Archive keeps all history visible and read-only. Unarchiving is always allowed. */
export async function setGroupArchived(
  uow: UnitOfWork,
  groupId: string,
  archived: boolean,
): Promise<GroupRecord> {
  return uow.transaction(async (repos) => {
    const existing = await requireGroup(repos, groupId);
    const status = archived ? 'archived' : 'active';
    if (existing.status === status) return existing;
    const updatedAt = nowIso();
    await repos.groups.setStatus(groupId, status, updatedAt);
    await logActivity(
      repos,
      groupId,
      archived ? 'group.archived' : 'group.unarchived',
      'group',
      groupId,
      archived ? `Archived group "${existing.name}"` : `Unarchived group "${existing.name}"`,
    );
    return { ...existing, status, updatedAt };
  });
}

export async function addMember(
  uow: UnitOfWork,
  groupId: string,
  input: MemberInput,
): Promise<MemberRow> {
  const member = normaliseMemberInput(input);
  return uow.transaction(async (repos) => {
    const group = await requireGroup(repos, groupId);
    requireActive(group);
    const now = nowIso();
    const record: MemberRow = {
      id: newId(),
      groupId,
      name: member.name,
      phone: member.phone,
      avatarRef: null,
      role: member.role,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    await repos.members.insert(record);
    await logActivity(
      repos,
      groupId,
      'member.added',
      'member',
      record.id,
      `Added ${record.name} to the group`,
    );
    return record;
  });
}

export async function updateMember(
  uow: UnitOfWork,
  memberId: string,
  input: MemberInput,
): Promise<MemberRow> {
  const member = normaliseMemberInput(input);
  return uow.transaction(async (repos) => {
    const existing = await requireMember(repos, memberId);
    const group = await requireGroup(repos, existing.groupId);
    requireActive(group);
    const updatedAt = nowIso();
    await repos.members.update({
      id: memberId,
      name: member.name,
      phone: member.phone,
      avatarRef: existing.avatarRef,
      role: member.role,
      updatedAt,
    });
    await logActivity(
      repos,
      existing.groupId,
      'member.updated',
      'member',
      memberId,
      `Updated ${member.name}`,
    );
    return { ...existing, name: member.name, phone: member.phone, role: member.role, updatedAt };
  });
}

/**
 * Members are deactivated, never deleted, so their financial history stays intact.
 * Inactive members are excluded from new expense participant lists.
 */
export async function setMemberActive(
  uow: UnitOfWork,
  memberId: string,
  active: boolean,
): Promise<MemberRow> {
  return uow.transaction(async (repos) => {
    const existing = await requireMember(repos, memberId);
    const group = await requireGroup(repos, existing.groupId);
    requireActive(group);
    const status = active ? 'active' : 'inactive';
    if (existing.status === status) return existing;
    const updatedAt = nowIso();
    await repos.members.setStatus(memberId, status, updatedAt);
    await logActivity(
      repos,
      existing.groupId,
      active ? 'member.reactivated' : 'member.deactivated',
      'member',
      memberId,
      `${active ? 'Reactivated' : 'Deactivated'} ${existing.name}`,
    );
    return { ...existing, status, updatedAt };
  });
}

async function requireGroup(repos: Repositories, groupId: string): Promise<GroupRecord> {
  const group = await repos.groups.get(groupId);
  if (!group) throw new ApplicationError('NOT_FOUND', 'That group no longer exists');
  return group;
}

async function requireMember(repos: Repositories, memberId: string): Promise<MemberRow> {
  const member = await repos.members.get(memberId);
  if (!member) throw new ApplicationError('NOT_FOUND', 'That member no longer exists');
  return member;
}

function requireActive(group: GroupRecord): void {
  if (group.status === 'archived') {
    throw new ApplicationError('ARCHIVED', 'This group is archived. Unarchive it to make changes.');
  }
}

async function logActivity(
  repos: Repositories,
  groupId: string,
  eventType: string,
  entityType: string,
  entityId: string,
  summary: string,
): Promise<void> {
  await repos.activity.append({
    id: newId(),
    groupId,
    eventType,
    entityType,
    entityId,
    summary,
    metadataJson: null,
    createdAt: nowIso(),
  });
}
