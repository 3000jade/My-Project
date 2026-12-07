export type WorkspaceRole = 'admin' | 'broker' | 'agent' | 'client' | 'public';

export interface WorkspaceScope {
  userId: string;
  role: WorkspaceRole;
  brokerId: string | null;
  isAdmin: boolean;
  isBroker: boolean;
  isAgent: boolean;
  isClient: boolean;
}

/**
 * Derives the authoritative workspace scope from the authenticated req.user object.
 * Never trusts query/body parameters for role or parent broker_id.
 */
export function resolveWorkspaceScope(user: any): WorkspaceScope {
  const role = (user?.role || 'public') as WorkspaceRole;
  const userId = user?.id ? String(user.id) : '';
  const supervisingBrokerId =
    user?.supervising_broker_id ||
    user?.profile?.supervising_broker_id ||
    user?.workspaceBrokerId ||
    null;

  const brokerId =
    role === 'broker'
      ? userId || null
      : role === 'agent'
        ? supervisingBrokerId
        : null;

  return {
    userId,
    role,
    brokerId,
    isAdmin: role === 'admin',
    isBroker: role === 'broker',
    isAgent: role === 'agent',
    isClient: role === 'client',
  };
}
