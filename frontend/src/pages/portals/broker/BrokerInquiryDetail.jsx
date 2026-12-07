import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import InquiryDetailShell from '../../../components/inquiries/InquiryDetailShell';
import InquiryConversationPanel from '../../../components/inquiries/InquiryConversationPanel';
import { inquiryService } from '../../../services/inquiryService';

export default function BrokerInquiryDetail() {
  const { id } = useParams();

  const [inquiry, setInquiry] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let mounted = true;
    async function fetchDetail() {
      setLoading(true);
      setError(null);
      try {
        const data = await inquiryService.getInquiryById(id);
        if (!mounted) return;
        if (data) {
          setInquiry(data);
        } else {
          setError(`Inquiry with ID "${id}" could not be found.`);
        }
      } catch (err) {
        if (mounted) setError(err.message || 'Error loading inquiry details.');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    fetchDetail();
    return () => {
      mounted = false;
    };
  }, [id]);

  return (
    <InquiryDetailShell
      testId="broker-inquiry-detail"
      loading={loading}
      error={error}
      inquiry={inquiry}
      backTo="/broker/inquiries"
      backLabel="Back to Overview"
      breadcrumbs={[
        { label: 'Dashboard', to: '/broker/dashboard' },
        { label: 'Inquiries', to: '/broker/inquiries' },
        { label: inquiry?.client_name || 'Detail' },
      ]}
      title={inquiry ? `Inquiry Dossier: ${inquiry.client_name}` : 'Inquiry Detail'}
      subtitle={
        inquiry
          ? `Ref: ${inquiry.reference_code || inquiry.id} • Consultant: ${inquiry.agent_name || 'Unassigned'}`
          : ''
      }
    >
      {inquiry && (
        <InquiryConversationPanel
          inquiry={inquiry}
          viewerRole="broker"
          propertyLinkTo={`/broker/properties/${inquiry.property_id}/edit`}
          propertyLinkLabel="Edit property"
          hideSessionBanner
        />
      )}
    </InquiryDetailShell>
  );
}
