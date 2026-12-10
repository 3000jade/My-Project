import React from 'react';
import AddClientModal from './AddClientModal';
import AddPractitionerModal from './AddPractitionerModal';

/**
 * AddUserModal
 * Thin backwards-compatible wrapper delegating Client accounts to AddClientModal
 * and Broker/Agent/Sales Admin accounts to AddPractitionerModal.
 */
export default function AddUserModal({
  isOpen,
  onClose,
  onUserCreated,
  onInviteSuccess,
  defaultRole = 'broker',
  defaultSupervisingBrokerId = '',
}) {
  if (defaultRole === 'client') {
    return (
      <AddClientModal
        isOpen={isOpen}
        onClose={onClose}
        onUserCreated={onUserCreated}
        onInviteSuccess={onInviteSuccess}
      />
    );
  }

  return (
    <AddPractitionerModal
      isOpen={isOpen}
      onClose={onClose}
      onUserCreated={onUserCreated}
      onInviteSuccess={onInviteSuccess}
      targetRole={defaultRole}
      lockedSupervisingBrokerId={defaultSupervisingBrokerId}
    />
  );
}
