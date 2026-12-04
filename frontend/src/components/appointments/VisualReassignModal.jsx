import React, { useEffect, useState } from 'react';
import { ArrowRight, Building2, Mail, Users } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ACTION_LABELS } from '@/constants/uiLabels';
import { propertyService } from '@/services/propertyService';
import { formatPesoShort, getPropertyThumbnail } from '@/utils/appointmentHelpers';
import {
  AgentPickerModal,
  PropertyPickerModal,
  SelectionTriggerButton,
} from './VisualAssignmentPickers';

export default function VisualReassignModal({
  appointment = null,
  open = false,
  onOpenChange,
  agents = [],
  properties = [],
  appointments = [],
  onConfirm,
}) {
  const [fetchedProperties, setFetchedProperties] = useState([]);
  const effectiveAgents = agents;
  const effectiveProperties = properties.length > 0 ? properties : fetchedProperties;

  const [selectedAgent, setSelectedAgent] = useState(null);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [propertyModalOpen, setPropertyModalOpen] = useState(false);

  useEffect(() => {
    if (!open || properties.length > 0) return;
    let active = true;
    propertyService
      .getProperties({ limit: 50 })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        setFetchedProperties(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, properties.length]);

  useEffect(() => {
    if (open && appointment) {
      const currentAgent =
        effectiveAgents.find((a) => String(a.id) === String(appointment.agent_id)) || null;
      const currentProp =
        effectiveProperties.find(
          (p) =>
            String(p.id) === String(appointment.property_id) ||
            p.title === appointment.property_title
        ) || null;
      setSelectedAgent(currentAgent);
      setSelectedProperty(currentProp);
      setAgentModalOpen(false);
      setPropertyModalOpen(false);
    }
  }, [open, appointment]);

  if (!appointment) return null;

  const nextAgentId = selectedAgent?.id || null;
  const nextAgentName = selectedAgent?.full_name || selectedAgent?.name || 'Unassigned Queue';
  const nextPropId = selectedProperty?.id || appointment.property_id;
  const nextPropTitle = selectedProperty?.title || appointment.property_title;
  const nextPropLocation = selectedProperty?.location || appointment.location;

  const agentChanged = String(nextAgentId || '') !== String(appointment.agent_id || '');
  const propertyChanged =
    String(nextPropId || '') !== String(appointment.property_id || '') ||
    nextPropTitle !== appointment.property_title;
  const hasChanges = agentChanged || propertyChanged;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!hasChanges) return;
    onConfirm?.({
      appointment,
      target_agent_id: nextAgentId,
      target_agent_name: nextAgentName,
      property_id: String(nextPropId),
      property_title: nextPropTitle,
      location: nextPropLocation,
      agentChanged,
      propertyChanged,
    });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="w-11/12 max-w-2xl max-h-svh overflow-y-auto p-8 gap-5">
          <DialogHeader>
            <DialogTitle className="text-xl">Reassign Agent &amp; Property</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <SelectionTriggerButton
              label="Assigned Agent"
              icon={Users}
              hasValue
              title={nextAgentName}
              subtitle={
                selectedAgent
                  ? selectedAgent.specialty || selectedAgent.email || 'Assigned agent'
                  : 'Assign to an agent later'
              }
              avatarName={nextAgentName}
              onClick={() => setAgentModalOpen(true)}
            />

            <SelectionTriggerButton
              label="Assigned Property"
              icon={Building2}
              hasValue
              title={nextPropTitle}
              subtitle={
                selectedProperty
                  ? `${selectedProperty.location} · ${formatPesoShort(selectedProperty.price_raw ?? selectedProperty.price)}`
                  : nextPropLocation || ''
              }
              thumbnailUrl={getPropertyThumbnail(selectedProperty)}
              onClick={() => setPropertyModalOpen(true)}
            />

            {/* Before -> After Summary */}
            {hasChanges && (
              <div className="rounded-lg border border-outline bg-surface-variant/40 p-3 flex flex-col gap-2 text-xs">
                <span className="font-medium text-on-surface">Summary of Changes</span>
                {agentChanged && (
                  <div className="flex items-center gap-2 flex-wrap text-on-surface-variant">
                    <span>Agent:</span>
                    <span className="line-through">
                      {appointment.agent_name || 'Unassigned Queue'}
                    </span>
                    <ArrowRight className="size-3.5 text-primary" />
                    <span className="font-medium text-on-surface">{nextAgentName}</span>
                  </div>
                )}
                {propertyChanged && (
                  <div className="flex items-center gap-2 flex-wrap text-on-surface-variant">
                    <span>Property:</span>
                    <span className="line-through">{appointment.property_title}</span>
                    <ArrowRight className="size-3.5 text-primary" />
                    <span className="font-medium text-on-surface">{nextPropTitle}</span>
                  </div>
                )}
                <p className="text-on-surface-variant flex items-center gap-1.5 pt-1">
                  <Mail className="size-3.5 text-primary shrink-0" />
                  {appointment.client_name} will receive an automatic email update (no re-approval
                  required).
                </p>
              </div>
            )}

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange?.(false)}>
                {ACTION_LABELS.cancel}
              </Button>
              <Button type="submit" disabled={!hasChanges}>
                Save Reassignment
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AgentPickerModal
        open={agentModalOpen}
        onOpenChange={setAgentModalOpen}
        agents={effectiveAgents}
        appointments={appointments}
        selectedAgentId={nextAgentId || ''}
        allowUnassigned
        onSelect={setSelectedAgent}
      />

      <PropertyPickerModal
        open={propertyModalOpen}
        onOpenChange={setPropertyModalOpen}
        properties={effectiveProperties}
        selectedPropertyId={nextPropId || ''}
        onSelect={setSelectedProperty}
      />
    </>
  );
}
