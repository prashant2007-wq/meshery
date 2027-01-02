import React, { useContext, useEffect } from 'react';
import { Alert } from '@sistent/sistent';
import { capitalize } from 'lodash';
import { Loading } from '@/components/designs/lifecycle/common';
import { NotificationCenterContext } from '@/components/layout/NotificationCenter';
import { OPERATION_CENTER_EVENTS } from 'machines/operationsCenter';
import { useImportMeshModelMutation } from '@/rtk-query/meshModel';
import {
  ModelImportedSection,
  ModelImportMessages,
} from '@/components/layout/NotificationCenter/formatters/model_registration';
import { ErrorMetadataFormatter } from '@/components/layout/NotificationCenter/formatters/error';
import { normalizeEventError } from '@/components/layout/NotificationCenter/formatters/event_error';
import { formatApiError, hasMeshkitError } from '@/utils/helpers/meshkitError';

const hasRenderableEventError = (value: unknown): boolean => {
  const normalized = normalizeEventError(value);
  if (!normalized) return false;
  return Boolean(
    normalized.code ||
    normalized.shortDescription ||
    normalized.longDescription.length > 0 ||
    normalized.causes.length > 0 ||
    normalized.probableCause.length > 0 ||
    normalized.suggestedRemediation.length > 0 ||
    normalized.referenceUrl,
  );
};

const FinishModelGenerateStep = ({
  requestBody,
  generateType,
}: {
  requestBody: any;
  generateType: string;
}) => {
  const [generateEvent, setGenerateEvent] = React.useState<any>();
  const { operationsCenterActorRef } = useContext(NotificationCenterContext);
  const [importMeshModel, { isLoading, error }] = useImportMeshModelMutation();

  useEffect(() => {
    const performImport = async () => {
      await importMeshModel({ importBody: requestBody });
    };

    performImport();
  }, []);

  useEffect(() => {
    const subscription = operationsCenterActorRef.on(
      OPERATION_CENTER_EVENTS.EVENT_RECEIVED_FROM_SERVER,
      (event) => {
        const serverEvent = event.data.event;
        if (serverEvent.action === generateType) {
          setGenerateEvent(serverEvent);
        }
      },
    );

    return () => subscription.unsubscribe();
  }, [operationsCenterActorRef, generateType]);

  const progressMessage = `${capitalize(generateType)}ing model`;

  if (isLoading) {
    return <Loading message={progressMessage} />;
  }
  if (error) {
    const eventError = generateEvent?.metadata?.error;
    if (hasRenderableEventError(eventError)) {
      return <ErrorMetadataFormatter metadata={eventError} event={generateEvent} />;
    }
    if (hasMeshkitError(error) && hasRenderableEventError(error.meshkit)) {
      return <ErrorMetadataFormatter metadata={error.meshkit} />;
    }
    const { message } = formatApiError(error, `Failed to ${generateType} model`);
    return <Alert severity="error">{message}</Alert>;
  }

  return (
    <>
      <ModelImportMessages message={generateEvent?.metadata?.ModelImportMessage} />
      <ModelImportedSection modelDetails={generateEvent?.metadata?.ModelDetails} />
    </>
  );
};

export default FinishModelGenerateStep;
